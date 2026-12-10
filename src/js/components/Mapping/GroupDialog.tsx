import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { MappingGroup, NewMappingGroup } from '../../react-query/apiTypes';
import { post } from '../../react-query/RosterQuery';

/** Creates a header map (a mapping group) for a state. It has no versions until the first save. */
export default function GroupDialog ({ stateCode, year, onCreated, onClose }: { stateCode: string; year: number; onCreated: (group: MappingGroup) => void; onClose: () => void }) {
  renderLog('GroupDialog');
  const [name, setName] = useState(`${stateCode} ${year} candidates`);
  const [groupYear, setGroupYear] = useState(String(year));
  const [electionType, setElectionType] = useState('');
  const [party, setParty] = useState('');
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  async function submit (e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setRefusal(null);
    const request: NewMappingGroup = {
      name: name.trim(),
      stateCode,
      year: groupYear.trim() ? Number(groupYear) : null,
      electionType: electionType.trim() || null,
      party: party.trim() || null,
      description: description.trim() || null,
    };
    try {
      onCreated(await post<MappingGroup>('/groups', request));
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : String(error));
      setSending(false);
    }
  }

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { component: 'form', onSubmit: submit } as never }}>
      <DialogTitle sx={{ color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' }}>New header map for {stateCode}</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ fontSize: '0.85rem', mb: 2 }}>
          A header map holds one state&apos;s column mapping and its saved versions. Most states need one. Make another only when a source changes shape, for example by election type or party.
        </Typography>
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 2, mt: 2 }}>
          <TextField label="Year (optional)" type="number" value={groupYear} onChange={(e) => setGroupYear(e.target.value)} />
          <TextField label="Election type (optional)" value={electionType} onChange={(e) => setElectionType(e.target.value)} />
          <TextField label="Party (optional)" value={party} onChange={(e) => setParty(e.target.value)} />
        </Box>
        <TextField label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} fullWidth multiline minRows={2} sx={{ mt: 2 }} />
        {refusal && <Alert severity="error" sx={{ mt: 2 }}>{refusal}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button type="submit" variant="contained" disabled={sending || name.trim() === ''}>{sending ? 'Creating…' : 'Create'}</Button>
        <Button onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}
