import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { MappingGroup, MappingSnapshot, SaveMappingVersion } from '../../react-query/apiTypes';
import { post } from '../../react-query/RosterQuery';

// Shared with the "Start a run" dialog, so a name typed once is remembered for both.
const NAME_KEY = 'roster-console.requested-by';

function savedName (): string {
  try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
}

/** Saves the screen's mapping as the header map's next version. */
export default function SaveVersionDialog ({ group, save, onSaved, onClose }: {
  group: MappingGroup; save: Omit<SaveMappingVersion, 'savedBy' | 'note'>; onSaved: (snapshot: MappingSnapshot) => void; onClose: () => void;
}) {
  renderLog('SaveVersionDialog');
  const [savedBy, setSavedBy] = useState(savedName);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const name = savedBy.trim();

  async function submit (e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setRefusal(null);
    try { localStorage.setItem(NAME_KEY, name); } catch { /* the name is only a convenience */ }
    try {
      onSaved(await post<MappingSnapshot>(`/groups/${group.mappingGroupId}/versions`, { ...save, savedBy: name, note: note.trim() || null }));
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : String(error));
      setSending(false);
    }
  }

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { component: 'form', onSubmit: submit } as never }}>
      <DialogTitle sx={{ color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' }}>Save version {(group.latestVersion ?? 0) + 1} of {group.name}</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ fontSize: '0.85rem', mb: 2 }}>
          Earlier versions are kept and stay readable from the header map history.
        </Typography>
        <TextField label="Your name" helperText="Recorded on the version" value={savedBy} onChange={(e) => setSavedBy(e.target.value)} fullWidth />
        <TextField label="Note (optional)" placeholder="What changed and why" value={note} onChange={(e) => setNote(e.target.value)} fullWidth multiline minRows={2} sx={{ mt: 2 }} />
        {refusal && <Alert severity="error" sx={{ mt: 2 }}>{refusal}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={sending || name === '' || name.length > 100}>{sending ? 'Saving…' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  );
}
