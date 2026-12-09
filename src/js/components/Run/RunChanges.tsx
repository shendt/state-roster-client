import { Box, Button, FormControl, MenuItem, Select, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { type ReactNode, useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import numberWithCommas from '../../common/utils/numberWithCommas';
import type { Changed, ComparedCandidate, ComparedMeasure, RunChangesData } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { changeSummary, fieldChangeText, isWithdrawal } from '../../utils/changeUtils';
import { minuteOf } from '../../utils/timeAndSizeFormat';
import Empty from '../Widgets/Empty';
import Pending from '../Widgets/Pending';
import To from '../Widgets/To';

// A section shows this many rows until asked for the rest. A collector change can add or remove every row.
const SHOWN = 100;

const candidateCells = (c: ComparedCandidate) => [c.office, c.district, c.county, <b key="name">{c.name}</b>, c.party, c.status];
const measureCells = (m: ComparedMeasure) => [m.measureId, m.title, m.jurisdiction, m.county];
const CANDIDATE_HEADINGS = ['Office', 'District', 'County', 'Candidate', 'Party', 'Filing Status'];
const MEASURE_HEADINGS = ['Measure', 'Title', 'Jurisdiction', 'County'];

function Section ({ title, color, headings, rows }: { title: string; color: string; headings: string[]; rows: ReactNode[][] }) {
  renderLog('RunChanges Section');
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="h3" sx={{ mb: 1, color }}>{title} {numberWithCommas(rows.length)}</Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow>{headings.map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {shown.map((cells, i) => (
              // Rows have no id, names repeat, and the rows hold no state, so the index is a safe key.
              // eslint-disable-next-line react/no-array-index-key
              <TableRow key={i} hover>{cells.map((cell, j) => <TableCell key={headings[j]}>{cell}</TableCell>)}</TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      {shown.length < rows.length && <Button size="small" onClick={() => setAll(true)} sx={{ mt: 1 }}>Show all {numberWithCommas(rows.length)}</Button>}
    </Box>
  );
}

function whatChanged<T> (row: Changed<T>, withdrawn = false) {
  return (
    <>
      {withdrawn && <Typography component="span" color="error" sx={{ fontSize: 'inherit', fontWeight: 500 }}>Withdrew. </Typography>}
      {row.fields.map((f) => <Box key={f.field} sx={{ overflowWrap: 'anywhere' }}>{fieldChangeText(f)}</Box>)}
    </>
  );
}

/** What changed in this run's election since an earlier run of it, the one just before unless another is picked. */
export default function RunChanges ({ runId }: { runId: number }) {
  renderLog('RunChanges');
  const [against, setAgainst] = useState<number | ''>('');
  const changes = useApi<RunChangesData>(`/runs/${runId}/changes${against ? `?against=${against}` : ''}`);
  if (!changes.data) return <Pending query={changes} />;

  const { against: before, earlier, candidates, measures } = changes.data;
  if (!before || !candidates || !measures) return <Empty>This is the first run of this election, so there is nothing to compare it with.</Empty>;

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1, flexWrap: 'wrap' }}>
        <Typography>Compared with</Typography>
        <FormControl size="small" sx={{ minWidth: 260 }}>
          <Select value={before.runId} onChange={(e) => setAgainst(Number(e.target.value))}>
            {earlier.map((r, i) => <MenuItem key={r.runId} value={r.runId}>Run {r.runId}, {minuteOf(r.createdAt)}{i === 0 ? ' (the run before)' : ''}</MenuItem>)}
          </Select>
        </FormControl>
        <To to={`/runs/${before.runId}`}>Open run {before.runId}</To>
      </Box>
      <Typography sx={{ mb: 3, fontWeight: 500 }}>
        {changeSummary(candidates, measures)}.
        <Typography component="span" color="text.secondary" sx={{ fontWeight: 400 }}> {numberWithCommas(candidates.unchanged)} candidates and {numberWithCommas(measures.unchanged)} measures are the same.</Typography>
      </Typography>

      <Section title="Candidates added" color="success.main" headings={CANDIDATE_HEADINGS} rows={candidates.added.map(candidateCells)} />
      <Section title="Candidates removed" color="error.main" headings={CANDIDATE_HEADINGS} rows={candidates.removed.map(candidateCells)} />
      <Section
        title="Candidates changed"
        color="secondary.main"
        headings={[...CANDIDATE_HEADINGS, 'What changed']}
        rows={candidates.changed.map((row) => [...candidateCells(row.after), whatChanged(row, isWithdrawal(row))])}
      />
      <Section title="Measures added" color="success.main" headings={MEASURE_HEADINGS} rows={measures.added.map(measureCells)} />
      <Section title="Measures removed" color="error.main" headings={MEASURE_HEADINGS} rows={measures.removed.map(measureCells)} />
      <Section
        title="Measures changed"
        color="secondary.main"
        headings={[...MEASURE_HEADINGS, 'What changed']}
        rows={measures.changed.map((row) => [...measureCells(row.after), whatChanged(row)])}
      />
    </>
  );
}
