import Close from '@mui/icons-material/Close';
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControl, IconButton, InputLabel, ListItemText, MenuItem, Select, Tooltip, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { CaptureTables, StateDetail, StateSummary } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { columnValues } from '../../utils/rulesetUtils';
import Pending from '../Widgets/Pending';

const titleSx = { display: 'flex', alignItems: 'center', gap: 1, color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' };
// Rows read from the chosen dataset. Process Rules sends at most 1000 values, so this stays well inside it.
const SAMPLE_ROWS = 50;

/** Tells the dialog which values are chosen, or null while none are, so its Use these values button knows. */
type OnValues = (values: string[] | null) => void;

/** The chosen columns' values from the first rows of a dataset, each value once. */
function ColumnValues ({ captureId, table, columns, onValues }: { captureId: number; table: string; columns: string[]; onValues: OnValues }) {
  renderLog('ColumnValues');
  const rows = useApi<CaptureTables>(`/captures/${captureId}/tables?table=${encodeURIComponent(table)}&limit=${SAMPLE_ROWS}`);
  const loaded = rows.data?.tables[0]?.name === table ? rows.data.tables[0] : null;
  const values = loaded ? columnValues(loaded, columns) : null;

  // values is a new array every render, so the effect keys on its contents.
  const contents = values === null ? null : JSON.stringify(values);
  useEffect(() => {
    onValues(contents === null ? null : JSON.parse(contents));
    return () => onValues(null);
  }, [contents, onValues]);

  if (!loaded || !values) return <Pending query={rows} />;
  return (
    <>
      <Typography sx={{ fontWeight: 500, mt: 3, mb: 1 }}>{values.length} value{values.length === 1 ? '' : 's'} from the first {loaded.rows.length} rows</Typography>
      <Box sx={{ border: '1px solid', borderColor: 'divider', maxHeight: 200, overflowY: 'auto', px: 1.5, py: 1 }}>
        {values.length === 0 && <Typography color="text.secondary">These columns have no values.</Typography>}
        {values.map((v) => <Typography key={v} sx={{ fontSize: '0.85rem' }}>{v === '' ? <Box component="span" sx={{ color: 'text.secondary' }}>(empty)</Box> : v}</Typography>)}
      </Box>
    </>
  );
}

/** The dataset and column pickers for one retrieve's tables. */
function RetrieveSamples ({ captureId, onValues }: { captureId: number; onValues: OnValues }) {
  renderLog('RetrieveSamples');
  const structure = useApi<CaptureTables>(`/captures/${captureId}/tables?limit=0`);
  const [table, setTable] = useState('');
  const [columns, setColumns] = useState<string[]>([]);
  if (structure.data?.captureId !== captureId) return <Pending query={structure} />;

  const chosen = structure.data.tables.find((t) => t.name === table);
  return (
    <>
      <FormControl fullWidth sx={{ mt: 3 }}>
        <InputLabel id="sample-dataset">Dataset</InputLabel>
        <Select labelId="sample-dataset" label="Dataset" value={table} onChange={(e) => { setTable(e.target.value); setColumns([]); }}>
          {structure.data.tables.map((t) => <MenuItem key={t.name} value={t.name}>{t.name} ({t.rowCount.toLocaleString()} rows)</MenuItem>)}
        </Select>
      </FormControl>
      <Typography color="text.secondary" sx={{ fontSize: '0.75rem', mt: 0.5 }}>From retrieve {captureId}, the newest with its files still on disk.</Typography>
      <FormControl fullWidth sx={{ mt: 3 }} disabled={!chosen}>
        <InputLabel id="sample-columns">Columns</InputLabel>
        <Select<string[]>
          labelId="sample-columns"
          label="Columns"
          multiple
          value={columns}
          onChange={(e) => setColumns(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
          renderValue={(selected) => selected.join(', ')}
        >
          {(chosen?.columns ?? []).map((c) => (
            <MenuItem key={c} value={c}>
              <Checkbox size="small" checked={columns.includes(c)} />
              <ListItemText primary={c} />
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {chosen && columns.length > 0 && <ColumnValues captureId={captureId} table={chosen.name} columns={columns} onValues={onValues} />}
    </>
  );
}

/** Finds the state's newest retrieve whose files are still on disk, since only those have tables to read. */
function StateSamples ({ stateCode, onValues }: { stateCode: string; onValues: OnValues }) {
  renderLog('StateSamples');
  const detail = useApi<StateDetail>(`/states/${stateCode}`);
  if (detail.data?.code !== stateCode) return <Pending query={detail} />;

  const newest = detail.data.captures.filter((c) => c.status === 'succeeded' && c.filesPresent).sort((a, b) => b.captureId - a.captureId)[0];
  if (!newest) return <Alert severity="info" sx={{ mt: 3 }}>{stateCode} has no retrieve with its files still on disk. Retrieve it first.</Alert>;
  return <RetrieveSamples key={newest.captureId} captureId={newest.captureId} onValues={onValues} />;
}

interface Props { rulesetName: string; initialStateCode: string | null; onChoose: (stateCode: string, values: string[]) => void; onClose: () => void }

/** Opens over the ruleset dialog to pick the values its rules are tried on: a state, one of its datasets, and the columns to read. */
export default function SelectSampleDataDialog ({ rulesetName, initialStateCode, onChoose, onClose }: Props) {
  renderLog('SelectSampleDataDialog');
  const states = useApi<StateSummary[]>('/states');
  const [stateCode, setStateCode] = useState(initialStateCode ?? '');
  const [values, setValues] = useState<string[] | null>(null);
  const implemented = (states.data ?? []).filter((s) => s.implemented);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={titleSx}>
        Select Sample Data
        <Tooltip title="Close">
          <IconButton onClick={onClose} sx={{ ml: 'auto' }}>
            <Close />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <Divider />
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Choose sample data to process with {rulesetName.trim() ? `the "${rulesetName.trim()}" Ruleset` : 'this Ruleset'}. You may choose multiple columns of incoming data.
        </Typography>
        {!states.data ? <Pending query={states} /> : (
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel id="sample-state">State</InputLabel>
            <Select labelId="sample-state" label="State" value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
              {implemented.map((s) => <MenuItem key={s.code} value={s.code}>{s.name}</MenuItem>)}
            </Select>
          </FormControl>
        )}
        {stateCode && <StateSamples key={stateCode} stateCode={stateCode} onValues={setValues} />}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="contained" disabled={!values?.length} onClick={() => onChoose(stateCode, values ?? [])}>Use these values</Button>
        <Button onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}
