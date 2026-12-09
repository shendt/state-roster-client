import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { renderLog } from '../../common/utils/logging';
import type { MappingGroup, MappingVersion } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { minuteOf } from '../../utils/timeAndSizeFormat';
import Empty from '../Widgets/Empty';
import Pending from '../Widgets/Pending';
import To from '../Widgets/To';

/** The header map's saved versions, newest first. Opening one loads it into the screen to start from. */
export default function HistoryDialog ({ group, editingVersion, onOpen, onClose }: {
  group: MappingGroup; editingVersion: number | null; onOpen: (version: number) => void; onClose: () => void;
}) {
  renderLog('HistoryDialog');
  const versions = useApi<MappingVersion[]>(`/groups/${group.mappingGroupId}/versions`);

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' }}>Header map history: {group.name}</DialogTitle>
      <DialogContent>
        {!versions.data && <Pending query={versions} />}
        {versions.data?.length === 0 && <Empty>Nothing saved yet.</Empty>}
        {versions.data && versions.data.length > 0 && (
          <Table size="small">
            <TableHead><TableRow><TableCell>Version</TableCell><TableCell>Saved</TableCell><TableCell>By</TableCell><TableCell>From</TableCell><TableCell>Note</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {versions.data.map((v) => (
                <TableRow key={v.mappingVersionId}>
                  <TableCell>{v.version}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{minuteOf(v.createdAt)}</TableCell>
                  <TableCell>{v.savedBy || 'unknown'}</TableCell>
                  <TableCell>{v.captureId ? <To to={`/retrieves/${v.captureId}`}>Retrieve {v.captureId}</To> : 'none'}</TableCell>
                  <TableCell>{v.note}</TableCell>
                  <TableCell align="right">
                    {v.version === editingVersion ? 'On screen' : <Button size="small" onClick={() => { onOpen(v.version); onClose(); }}>Open</Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
