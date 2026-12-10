import { Button, Dialog, DialogActions, DialogContent, Typography } from '@mui/material';
import { renderLog } from '../../common/utils/logging';

export interface Confirm { text: string; action: string; onConfirm: () => void }

/** Asks before an action that discards unsaved changes. */
export default function ConfirmDialog ({ confirm, onClose }: { confirm: Confirm; onClose: () => void }) {
  renderLog('ConfirmDialog');
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogContent><Typography>{confirm.text}</Typography></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="contained" color="error" onClick={() => { onClose(); confirm.onConfirm(); }}>{confirm.action}</Button>
        <Button onClick={onClose}>Keep editing</Button>
      </DialogActions>
    </Dialog>
  );
}
