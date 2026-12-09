import { Box, Button, IconButton, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { renderLog } from '../../common/utils/logging';
import numberWithCommas from '../../common/utils/numberWithCommas';
import type { RowFilter, RowFilterOperator } from '../../react-query/apiTypes';
import { columnFilter } from '../../utils/mappingUtils';

interface Props {
  filters: RowFilter[];
  operators: RowFilterOperator[];
  tableColumns: string[];
  /** Rows of this table the filters keep, and its row count; undefined while the preview loads. */
  kept: number | undefined;
  rowCount: number;
  onChange: (filters: RowFilter[]) => void;
}

/** Which source rows are candidates: every filter that applies to a row must pass for the row to be mapped. */
export default function RowFilterPanel ({ filters, operators, tableColumns, kept, rowCount, onChange }: Props) {
  renderLog('RowFilterPanel');
  const change = (index: number, filter: RowFilter) => onChange(filters.map((f, i) => (i === index ? filter : f)));

  let summary = 'Every row of this table is imported. Add a filter to leave out rows that are not candidates, such as blank or write-in rows.';
  if (filters.length > 0) summary = kept === undefined ? 'Counting rows…' : `${numberWithCommas(kept)} of ${numberWithCommas(rowCount)} rows of this table pass the filters and are imported.`;

  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
      <Stack direction="row" useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography sx={{ fontWeight: 500 }}>Rows to import</Typography>
          <Typography color="text.secondary" sx={{ fontSize: '0.8rem' }}>{summary}</Typography>
        </Box>
        <Button size="small" onClick={() => onChange([...filters, columnFilter(tableColumns[0] ?? '')])}>Add row filter</Button>
      </Stack>

      {filters.map((filter, i) => {
        const op = operators.find((o) => o.name === filter.operator);
        const here = tableColumns.includes(filter.sourceColumn);
        return (
          // Filters have no id; the list only changes through this panel, so the position is a stable key.
          // eslint-disable-next-line react/no-array-index-key
          <Stack key={i} direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', mt: 1.5 }}>
            <Typography sx={{ fontSize: '0.85rem', minWidth: 44 }}>{i === 0 ? 'Keep if' : 'and'}</Typography>
            <TextField select size="small" label="Column" value={filter.sourceColumn} onChange={(e) => change(i, { ...filter, sourceColumn: e.target.value })} sx={{ minWidth: 200 }}>
              {!here && filter.sourceColumn && <MenuItem value={filter.sourceColumn}>{filter.sourceColumn} (not in this table)</MenuItem>}
              {tableColumns.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Test" value={filter.operator} onChange={(e) => change(i, { ...filter, operator: e.target.value })} sx={{ minWidth: 190 }}>
              {operators.map((o) => <MenuItem key={o.name} value={o.name}>{o.summary}</MenuItem>)}
            </TextField>
            {op?.needsValue && (
              // Applied on blur or Enter, not per keystroke, since each change re-runs the preview over the retrieve.
              <TextField
                key={`value:${filter.value ?? ''}`}
                size="small"
                label="Value"
                defaultValue={filter.value ?? ''}
                onBlur={(e) => { if (e.target.value !== (filter.value ?? '')) change(i, { ...filter, value: e.target.value }); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                sx={{ minWidth: 200 }}
              />
            )}
            <IconButton size="small" aria-label="Remove row filter" onClick={() => onChange(filters.filter((_, j) => j !== i))}><CloseIcon fontSize="small" /></IconButton>
            {!here && <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>This table has no such column, so the filter does not apply to it.</Typography>}
          </Stack>
        );
      })}
      {filters.length > 0 && (
        <Typography color="text.secondary" sx={{ fontSize: '0.75rem', mt: 1.5 }}>
          A filter applies to every table with its column. Tests ignore case and surrounding spaces. Rows left out are greyed below.
        </Typography>
      )}
    </Paper>
  );
}
