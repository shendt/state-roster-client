import { Alert, Box, Button, Checkbox, MenuItem, Select, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import styled from 'styled-components';
import { renderLog } from '../../common/utils/logging';
import type { Capture, Election, MappingGroup } from '../../react-query/apiTypes';
import { discoverElections, setElectionMappingGroup, useApi } from '../../react-query/RosterQuery';
import { groupChoices, isElectionList, selectedIn } from '../../utils/electionUtils';
import { setShowStartRunModal } from '../Navigation/AppModals';
import { textSecondary } from '../Style/consoleTheme';
import { monoFont } from '../Style/textStyles';
import Empty from '../Widgets/Empty';
import Pending from '../Widgets/Pending';

const BUILT_IN = 'built-in';

interface RowProps { election: Election; groups: MappingGroup[] | undefined; selected: boolean; onSelect: (selected: boolean) => void }

function ElectionRow ({ election, groups, selected, onSelect }: RowProps) {
  renderLog('ElectionRow');
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  async function choose (value: string) {
    setSaving(true);
    setRefusal(null);
    try {
      await setElectionMappingGroup(election.electionId, value === BUILT_IN ? null : Number(value));
      // An election is shared by every retrieve that shows it, so a change refreshes every list of elections.
      await queryClient.invalidateQueries({ predicate: (q) => isElectionList(q.queryKey[0]) });
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : String(error));
    }
    setSaving(false);
  }

  return (
    <TableRow selected={selected}>
      <TableCell padding="checkbox">
        <Checkbox checked={selected} onChange={(e) => onSelect(e.target.checked)} slotProps={{ input: { 'aria-label': `Select ${election.electionName}` } }} />
      </TableCell>
      <DateCell>{election.electionDate}</DateCell>
      <TableCell>
        {election.electionName}
        <Muted>{election.electionType}, source id {election.sourceElectionId}</Muted>
      </TableCell>
      <SeriesCell>{election.seriesKey}</SeriesCell>
      <TableCell>
        <GroupSelect size="small" disabled={saving} value={election.mappingGroupId === null ? BUILT_IN : String(election.mappingGroupId)} onChange={(e) => choose(String(e.target.value))}>
          <MenuItem value={BUILT_IN}>Built-in (no mapping)</MenuItem>
          {groupChoices(groups, election).map((c) => <MenuItem key={c.value} value={c.value} disabled={c.disabled}>{c.label}</MenuItem>)}
        </GroupSelect>
        {election.mappingGroupSource && <Muted>{election.mappingGroupSource === 'inherited' ? 'inherited from the series' : 'assigned'}</Muted>}
        {refusal && <RowAlert severity="error">{refusal}</RowAlert>}
      </TableCell>
    </TableRow>
  );
}

// The elections a retrieve shows, and the mapping group each one's candidates are built with when it is normalized.
export default function CaptureElections ({ capture }: { capture: Capture }) {
  renderLog('CaptureElections');
  const queryClient = useQueryClient();
  const elections = useApi<Election[]>(`/captures/${capture.captureId}/elections`);
  // Every state's groups, since an election can inherit another state's group through a shared series.
  const groups = useApi<MappingGroup[]>('/groups');
  const [discovering, setDiscovering] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const canDiscover = capture.status === 'succeeded' && capture.filesPresent;
  const shown = elections.data ?? [];
  const discoverLabel = shown.length > 0 ? 'Discover again' : 'Discover elections';
  const selected = selectedIn(shown, selectedIds);
  const allSelected = shown.length > 0 && selected.length === shown.length;

  function select (electionId: number, on: boolean) {
    setSelectedIds((ids) => (on ? [...ids, electionId] : ids.filter((id) => id !== electionId)));
  }

  async function discover () {
    setDiscovering(true);
    setNotice(null);
    setRefusal(null);
    try {
      const found = await discoverElections(capture.captureId);
      await queryClient.invalidateQueries({ predicate: (q) => isElectionList(q.queryKey[0]) });
      setNotice(`Found ${found.elections.length} election${found.elections.length === 1 ? '' : 's'}, ${found.added} new.`);
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : String(error));
    }
    setDiscovering(false);
  }

  return (
    <>
      <TitleRow>
        <Title variant="h2">Elections in this retrieve</Title>
        {canDiscover && <Button variant="outlined" disabled={discovering} onClick={() => discover()}>{discovering ? 'Discovering…' : discoverLabel}</Button>}
        {canDiscover && shown.length > 0 && (
          <Button
            variant="contained"
            disabled={selected.length === 0}
            onClick={() => setShowStartRunModal(true, { stateCode: capture.stateCode, normalizeCaptureId: capture.captureId, electionIds: selected })}
          >
            Normalize selected ({selected.length})
          </Button>
        )}
      </TitleRow>
      <Intro>A normalize builds each election&apos;s candidates with the mapping group chosen here. A new election starts with its series&apos; previous group.</Intro>
      {notice && <SectionAlert severity="success" onClose={() => setNotice(null)}>{notice}</SectionAlert>}
      {refusal && <SectionAlert severity="error">{refusal}</SectionAlert>}
      {!elections.data && <Pending query={elections} />}
      {elections.data && shown.length === 0 && <Empty>{canDiscover ? 'None recorded yet. Discover them, or normalize this retrieve.' : 'None recorded.'}</Empty>}
      {shown.length > 0 && (
        <TableScroll>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={selected.length > 0 && !allSelected}
                    onChange={() => setSelectedIds(allSelected ? [] : shown.map((e) => e.electionId))}
                    slotProps={{ input: { 'aria-label': 'Select every election' } }}
                  />
                </TableCell>
                <TableCell>Date</TableCell><TableCell>Election</TableCell><TableCell>Series</TableCell><TableCell>Mapping Group</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((e) => (
                <ElectionRow key={e.electionId} election={e} groups={groups.data} selected={selected.includes(e.electionId)} onSelect={(on) => select(e.electionId, on)} />
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </>
  );
}

const DateCell = styled(TableCell)`
  white-space: nowrap;
`;

const SeriesCell = styled(TableCell)`
  font-family: ${monoFont};
  font-size: 0.75rem;
`;

const Muted = styled(Typography)`
  color: ${textSecondary};
  font-size: 0.75rem;
`;

const GroupSelect = styled(Select)`
  min-width: 220px;
`;

const RowAlert = styled(Alert)`
  margin-top: 8px;
`;

const TitleRow = styled(Box)`
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
`;

const Title = styled(Typography)`
  flex-grow: 1;
`;

const Intro = styled(Typography)`
  color: ${textSecondary};
  margin-bottom: 12px;
`;

const SectionAlert = styled(Alert)`
  margin-bottom: 12px;
`;

const TableScroll = styled(Box)`
  overflow-x: auto;
`;
