import { Alert, Box, Button, Checkbox, MenuItem, Select, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { Capture, Election, MappingGroup } from '../../react-query/apiTypes';
import { discoverElections, setElectionMappingGroup, useApi } from '../../react-query/RosterQuery';
import { groupChoices, isElectionList, selectedIn } from '../../utils/electionUtils';
import { setShowStartRunModal } from '../Navigation/AppModals';
import { mono } from '../Style/textStyles';
import Empty from '../Widgets/Empty';
import Pending from '../Widgets/Pending';

const BUILT_IN = 'built-in';
const muted = { color: 'text.secondary', fontSize: '0.75rem' };

// groups is undefined while it loads.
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
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{election.electionDate}</TableCell>
      <TableCell>
        {election.electionName}
        <Typography sx={muted}>{election.electionType}, source id {election.sourceElectionId}</Typography>
      </TableCell>
      <TableCell sx={mono}>{election.seriesKey}</TableCell>
      <TableCell>
        <Select size="small" sx={{ minWidth: 220 }} disabled={saving} value={election.mappingGroupId === null ? BUILT_IN : String(election.mappingGroupId)} onChange={(e) => choose(e.target.value)}>
          <MenuItem value={BUILT_IN}>Built-in (no mapping)</MenuItem>
          {groupChoices(groups, election).map((c) => <MenuItem key={c.value} value={c.value} disabled={c.disabled}>{c.label}</MenuItem>)}
        </Select>
        {election.mappingGroupSource && <Typography sx={muted}>{election.mappingGroupSource === 'inherited' ? 'inherited from the series' : 'assigned'}</Typography>}
        {refusal && <Alert severity="error" sx={{ mt: 1 }}>{refusal}</Alert>}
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Typography variant="h2" sx={{ flexGrow: 1 }}>Elections in this retrieve</Typography>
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
      </Box>
      <Typography color="text.secondary" sx={{ mb: 1.5 }}>A normalize builds each election&apos;s candidates with the mapping group chosen here. A new election starts with its series&apos; previous group.</Typography>
      {notice && <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      {refusal && <Alert severity="error" sx={{ mb: 1.5 }}>{refusal}</Alert>}
      {!elections.data && <Pending query={elections} />}
      {elections.data && shown.length === 0 && <Empty>{canDiscover ? 'None recorded yet. Discover them, or normalize this retrieve.' : 'None recorded.'}</Empty>}
      {shown.length > 0 && (
        <Box sx={{ overflowX: 'auto' }}>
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
        </Box>
      )}
    </>
  );
}
