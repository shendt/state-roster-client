import { Alert, Button, IconButton, MenuItem, Stack, TextField } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { renderLog } from '../common/utils/logging';
import GroupDialog from '../components/Mapping/GroupDialog';
import MappingEditor from '../components/Mapping/MappingEditor';
import { setShowFindRulesetModal } from '../components/Navigation/AppModals';
import ConfirmDialog, { type Confirm } from '../components/Widgets/ConfirmDialog';
import LinkButton from '../components/Widgets/LinkButton';
import PageHeader from '../components/Widgets/PageHeader';
import Pending from '../components/Widgets/Pending';
import webAppConfig from '../config';
import type { CaptureDetail, CaptureTables, MappingGroup, RowFilterOperator, StateDetail, TargetField } from '../react-query/apiTypes';
import { useApi } from '../react-query/RosterQuery';

const NEW_GROUP = -1;

/** The header mapping screen for one retrieve: its extracted tables matched to WeVote's candidate fields. */
export default function MappingPage () {
  renderLog('MappingPage');
  const { id = '' } = useParams();
  const detail = useApi<CaptureDetail>(`/captures/${id}`);
  if (!detail.data) return <Pending query={detail} />;
  return <MappingForCapture captureId={Number(id)} stateCode={detail.data.capture.stateCode} year={detail.data.capture.year} />;
}

function MappingForCapture ({ captureId, stateCode, year }: { captureId: number; stateCode: string; year: number }) {
  renderLog('MappingForCapture');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useSearchParams();
  const state = useApi<StateDetail>(`/states/${stateCode}`);
  const structure = useApi<CaptureTables>(`/captures/${captureId}/tables?limit=0`);
  const targets = useApi<TargetField[]>('/targets');
  const operators = useApi<RowFilterOperator[]>('/filter-operators');
  const groups = useApi<MappingGroup[]>(`/groups?state=${stateCode}`);
  const [creating, setCreating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const onDirty = useCallback((value: boolean) => setDirty(value), []);

  // The header map named in the address, else the state's newest one.
  const groupList = groups.data ?? [];
  const group = groupList.find((g) => String(g.mappingGroupId) === search.get('group')) ?? groupList[0];
  const retrievePath = `/retrieves/${captureId}`;

  const leave = (to: string) => {
    if (dirty) setConfirm({ text: 'Leave without saving? The changes on screen are lost.', action: 'Leave', onConfirm: () => navigate(to) });
    else navigate(to);
  };
  const pickGroup = (groupId: number) => {
    if (groupId === NEW_GROUP) { setCreating(true); return; }
    const pick = () => setSearch({ group: String(groupId) });
    if (dirty) setConfirm({ text: 'Switching header maps discards the changes on screen.', action: 'Discard and switch', onConfirm: pick });
    else pick();
  };

  const stateName = state.data?.name ?? stateCode;
  const ready = structure.data && targets.data && operators.data && groups.data;
  return (
    <>
      <Helmet><title>{`Header Mapping ${stateCode}, retrieve ${captureId} - ${webAppConfig.NAME_FOR_BROWSER_TAB_TITLE}`}</title></Helmet>
      <IconButton aria-label="Back to the retrieve" onClick={() => leave(retrievePath)} sx={{ border: '1px solid', borderColor: 'divider', mb: 1 }}><ArrowBackIcon /></IconButton>
      <PageHeader
        crumbs={[['National – US States', '/'], [stateCode, `/states/${stateCode}`], [`Retrieve ${captureId}`, retrievePath]]}
        title={`Header Mapping: ${stateName}`}
        actions={groups.data && groups.data.length > 0 && group && (
          <TextField select size="small" label="Header map" value={group.mappingGroupId} onChange={(e) => pickGroup(Number(e.target.value))} sx={{ minWidth: 260 }}>
            {groups.data.map((g) => <MenuItem key={g.mappingGroupId} value={g.mappingGroupId}>{g.name}{g.latestVersion ? `, version ${g.latestVersion}` : ', not saved yet'}</MenuItem>)}
            <MenuItem value={NEW_GROUP}><em>New header map…</em></MenuItem>
          </TextField>
        )}
      />
      {group && (
        <Stack direction="row" spacing={3} sx={{ mt: -2, mb: 2 }}>
          <LinkButton onClick={() => setShowHistory(true)}>Header map history</LinkButton>
          <LinkButton onClick={() => setShowFindRulesetModal(true)}>Edit rulesets</LinkButton>
        </Stack>
      )}

      {!ready && <Pending query={[structure, targets, operators, groups].find((q) => q.error) ?? structure} />}
      {ready && !group && (
        <Alert severity="info" action={<Button onClick={() => setCreating(true)}>Create header map</Button>}>
          {stateName} has no header map yet. Create one to start matching this retrieve&apos;s columns.
        </Alert>
      )}
      {ready && group && (
        <MappingEditor
          key={group.mappingGroupId}
          captureId={captureId}
          group={group}
          structure={structure.data!}
          targets={targets.data!}
          operators={operators.data!}
          showHistory={showHistory}
          onHistoryClose={() => setShowHistory(false)}
          onDirty={onDirty}
        />
      )}

      {confirm && <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />}
      {creating && (
        <GroupDialog
          stateCode={stateCode}
          year={year}
          onClose={() => setCreating(false)}
          onCreated={async (created) => {
            setCreating(false);
            await queryClient.invalidateQueries({ queryKey: [`/groups?state=${stateCode}`]});
            setSearch({ group: String(created.mappingGroupId) });
          }}
        />
      )}
    </>
  );
}
