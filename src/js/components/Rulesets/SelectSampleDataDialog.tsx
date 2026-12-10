import Close from '@mui/icons-material/Close';
import { Alert, Button, Checkbox, Dialog, DialogContent, Divider, FormControl, InputLabel, ListItemText, MenuItem, Select, Tooltip, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { renderLog } from '../../common/utils/logging';
import type { CaptureTables, StateDetail, StateSummary } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { columnValues } from '../../utils/rulesetUtils';
import { textSecondary } from '../Style/consoleTheme';
import { CloseButton, ModalFooter, ModalTitle, ScrollBox, SectionHeading } from '../Style/dialogStyles';
import Pending from '../Widgets/Pending';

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
      <SectionHeading>{values.length} value{values.length === 1 ? '' : 's'} from the first {loaded.rows.length} rows</SectionHeading>
      <ValuesBox $maxHeight={200}>
        {values.length === 0 && <Typography color="text.secondary">These columns have no values.</Typography>}
        {values.map((v) => <Value key={v}>{v === '' ? <EmptyValue>(empty)</EmptyValue> : v}</Value>)}
      </ValuesBox>
    </>
  );
}

function RetrieveSamples ({ captureId, onValues }: { captureId: number; onValues: OnValues }) {
  renderLog('RetrieveSamples');
  const structure = useApi<CaptureTables>(`/captures/${captureId}/tables?limit=0`);
  const [table, setTable] = useState('');
  const [columns, setColumns] = useState<string[]>([]);
  if (structure.data?.captureId !== captureId) return <Pending query={structure} />;

  const chosen = structure.data.tables.find((t) => t.name === table);
  return (
    <>
      <Picker fullWidth>
        <InputLabel id="sample-dataset">Dataset</InputLabel>
        <Select labelId="sample-dataset" label="Dataset" value={table} onChange={(e) => { setTable(e.target.value); setColumns([]); }}>
          {structure.data.tables.map((t) => <MenuItem key={t.name} value={t.name}>{t.name} ({t.rowCount.toLocaleString()} rows)</MenuItem>)}
        </Select>
      </Picker>
      <RetrieveNote>From retrieve {captureId}, the newest with its files still on disk.</RetrieveNote>
      <Picker fullWidth disabled={!chosen}>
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
      </Picker>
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
  if (!newest) return <NoRetrieve severity="info">{stateCode} has no retrieve with its files still on disk. Retrieve it first.</NoRetrieve>;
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
      <ModalTitle>
        Select Sample Data
        <Tooltip title="Close">
          <CloseButton onClick={onClose}>
            <Close />
          </CloseButton>
        </Tooltip>
      </ModalTitle>
      <Divider />
      <DialogContent>
        <Description>
          Choose sample data to process with {rulesetName.trim() ? `the "${rulesetName.trim()}" Ruleset` : 'this Ruleset'}. You may choose multiple columns of incoming data.
        </Description>
        {!states.data ? <Pending query={states} /> : (
          <StatePicker fullWidth>
            <InputLabel id="sample-state">State</InputLabel>
            <Select labelId="sample-state" label="State" value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
              {implemented.map((s) => <MenuItem key={s.code} value={s.code}>{s.name}</MenuItem>)}
            </Select>
          </StatePicker>
        )}
        {stateCode && <StateSamples key={stateCode} stateCode={stateCode} onValues={setValues} />}
      </DialogContent>
      <ModalFooter>
        <Button variant="contained" disabled={!values?.length} onClick={() => onChoose(stateCode, values ?? [])}>Use these values</Button>
        <Button onClick={onClose}>Cancel</Button>
      </ModalFooter>
    </Dialog>
  );
}

const ValuesBox = styled(ScrollBox)`
  padding: 8px 12px;
`;

const Value = styled(Typography)`
  font-size: 0.85rem;
`;

const EmptyValue = styled('span')`
  color: ${textSecondary};
`;

const Picker = styled(FormControl)`
  margin-top: 24px;
`;

const RetrieveNote = styled(Typography)`
  color: ${textSecondary};
  font-size: 0.75rem;
  margin-top: 4px;
`;

const NoRetrieve = styled(Alert)`
  margin-top: 24px;
`;

const Description = styled(Typography)`
  color: ${textSecondary};
  margin-bottom: 16px;
`;

const StatePicker = styled(FormControl)`
  margin-top: 8px;
`;
