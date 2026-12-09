import { Box, Button, IconButton, Menu, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { MappingSnapshot, PreviewData, SourceTable, TargetColumnMapping, TargetField } from '../../react-query/apiTypes';
import LinkButton from '../Widgets/LinkButton';
import { columnState, describeInput, isCombinedOn, rulesetsLabel, soleColumnOf, type ColumnState } from '../../utils/mappingUtils';

export type ColumnFilter = 'all' | 'unmapped' | 'mapped';

// One card per column and target it fills; a column with no target gets an empty card, and Duplicate adds more.
// slot marks an empty card that Duplicate added; owned is whether the column already fills a target of its own.
interface Card { key: string; column: string | null; target: string | null; slot?: boolean; owned?: boolean }

const stateLabel: Record<ColumnState, [string, string]> = {
  unmatched: ['to be matched', 'success.main'],
  ignored: ['ignored', 'error.main'],
  matched: ['matched', 'text.secondary'],
};

const band = { bgcolor: '#6f8fc4', color: '#fff', fontWeight: 500, fontSize: '0.8rem', py: 0.5 };
const cell = { minWidth: 190, maxWidth: 280, textAlign: 'center', borderRight: '1px solid #e6e8ee', fontSize: '0.8rem', overflowWrap: 'anywhere' } as const;

function Band ({ span, title, help }: { span: number; title: string; help: string }) {
  return (
    <TableRow>
      <TableCell colSpan={span} sx={band}>
        {/* Sticky, so the title stays in view when a wide table (WV has 59 columns) is scrolled sideways. */}
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', position: 'sticky', left: 8, width: 'max-content' }}>
          <span>{title}</span>
          <Tooltip title={help}><InfoOutlinedIcon sx={{ fontSize: '1rem' }} /></Tooltip>
        </Stack>
      </TableCell>
    </TableRow>
  );
}

function MoreMenu ({ label, items }: { label: string; items: [string, () => void, boolean?][] }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton size="small" aria-label={label} onClick={(e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)} sx={{ p: 0.25 }}><MoreVertIcon fontSize="small" /></IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <Typography color="text.secondary" sx={{ px: 2, py: 0.5, fontSize: '0.8rem' }}>Additional options</Typography>
        {items.filter(([, , hidden]) => !hidden).map(([text, act]) => (
          <MenuItem key={text} onClick={() => { setAnchor(null); act(); }}>{text}</MenuItem>
        ))}
      </Menu>
    </>
  );
}

function Value ({ text, error }: { text: string | null | undefined; error?: string | null }) {
  if (error) return <Typography color="error" sx={{ fontSize: 'inherit' }}>{error}</Typography>;
  return <>{text}</>;
}

interface Props {
  table: SourceTable;
  columns: TargetColumnMapping[];
  ignored: { sourceTable: string | null; sourceColumn: string }[];
  saved: MappingSnapshot | null;
  current: PreviewData | undefined;
  previous: PreviewData | undefined;
  slots: Record<string, number>;
  filter: ColumnFilter;
  targets: TargetField[];
  /** owned: the column already filled a target, so the card matched was a Duplicate slot that is now used up. */
  onMatch: (column: string, target: string, owned: boolean) => void;
  onIgnore: (column: string, on: boolean) => void;
  onSlots: (column: string, change: number) => void;
  /** Opens the full editor: inputs and rulesets. Used for combined columns. */
  onEdit: (mapping: TargetColumnMapping) => void;
  /** Opens the Choose Ruleset modal for the target's rulesets. */
  onRulesets: (mapping: TargetColumnMapping) => void;
  /** Opens the Add Ruleset modal, testing on the target's values. */
  onAddRule: (mapping: TargetColumnMapping) => void;
  onCombine: (column: string | null) => void;
  onFilterRows: (column: string) => void;
  onRemove: (target: string) => void;
}

/** The wireframe's grid: a card per source column with its match, then the incoming rows, this mapping's output and the saved version's output. */
export default function MappingGrid ({ table, columns, ignored, saved, current, previous, slots, filter, targets, onMatch, onIgnore, onSlots, onEdit, onRulesets, onAddRule, onCombine, onFilterRows, onRemove }: Props) {
  renderLog('MappingGrid');
  const [choices, setChoices] = useState<Record<string, string>>({});

  // The saved version's target for a column, offered first when the column is not matched yet.
  const suggestion = (column: string) => {
    const target = saved?.columns.find((m) => soleColumnOf(m, table.name) === column)?.targetColumn;
    return target && !columns.some((m) => m.targetColumn === target) ? target : '';
  };

  const cards: Card[] = [];
  table.columns.forEach((column) => {
    const state = columnState(columns, ignored, table.name, column);
    const own = columns.filter((m) => soleColumnOf(m, table.name) === column);
    if (filter === 'unmapped' && state === 'matched') return;
    if (filter === 'mapped' && state !== 'matched') return;
    own.forEach((m) => cards.push({ key: `${column}\u0000=${m.targetColumn}`, column, target: m.targetColumn }));
    const owned = own.length > 0;
    const empty = (owned ? 0 : 1) + (slots[column] ?? 0);
    for (let i = 0; i < empty; i++) cards.push({ key: `${column}\u0000#${i}`, column, target: null, slot: owned || i > 0, owned });
  });
  if (filter !== 'unmapped') {
    columns.filter((m) => isCombinedOn(m, table.name, table.columns)).forEach((m) => cards.push({ key: `\u0000=${m.targetColumn}`, column: null, target: m.targetColumn }));
  }

  if (cards.length === 0) {
    return <Typography color="text.secondary" sx={{ py: 3 }}>{filter === 'mapped' ? 'No column of this table is mapped yet.' : 'Every column of this table is mapped.'}</Typography>;
  }

  const columnIndex = new Map(table.columns.map((c, i) => [c, i]));
  const mappingOf = (target: string | null) => columns.find((m) => m.targetColumn === target);
  const cellOf = (data: PreviewData | undefined, row: number, target: string | null) => (target ? data?.rows[row]?.find((c) => c.targetColumn === target) : undefined);
  const savedTarget = (card: Card) => card.target ?? (card.column ? saved?.columns.find((m) => soleColumnOf(m, table.name) === card.column)?.targetColumn ?? null : null);

  function header (card: Card): ReactNode {
    if (card.column === null) {
      const mapping = mappingOf(card.target)!;
      return (
        <>
          <Typography sx={{ fontWeight: 500, fontSize: '0.85rem' }}>Combined</Typography>
          <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>{mapping.inputs.map((i) => describeInput(i, table.name)).join(' + ')}</Typography>
        </>
      );
    }
    const { column } = card;
    const state = card.target ? 'matched' : columnState(columns, ignored, table.name, column);
    const [label, color] = stateLabel[state];
    const ignoredNow = state === 'ignored';
    return (
      <>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ fontWeight: 500, fontSize: '0.85rem' }}>{column}</Typography>
          <MoreMenu label={`Options for ${column}`}
            items={[
              ['Ignore column', () => onIgnore(column, true), state !== 'unmatched'],
              ['Stop ignoring', () => onIgnore(column, false), !ignoredNow],
              ['Duplicate column', () => onSlots(column, 1), ignoredNow],
              ['Add combined column', () => onCombine(column), false],
              ['Filter rows by this column', () => onFilterRows(column), false],
            ]}
          />
        </Stack>
        <Typography sx={{ fontSize: '0.75rem', color }}>{label}</Typography>
      </>
    );
  }

  function control (card: Card): ReactNode {
    const mapping = mappingOf(card.target);
    if (mapping) {
      // A column's own card picks rulesets; a combined card also edits what it reads.
      return (
        <>
          <Typography sx={{ fontWeight: 500, mt: 1 }}>{mapping.targetColumn}</Typography>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'center' }}>
            <LinkButton onClick={() => (card.column === null ? onEdit(mapping) : onRulesets(mapping))}>Edit</LinkButton>
            <Typography color="text.secondary">|</Typography>
            <MoreMenu label={`Options for ${mapping.targetColumn}`}
              items={[
                ['Add rule to column', () => onAddRule(mapping)],
                ['Remove match', () => onRemove(mapping.targetColumn)],
              ]}
            />
          </Stack>
          <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>{rulesetsLabel(mapping)}</Typography>
        </>
      );
    }

    const column = card.column!;
    const state = columnState(columns, ignored, table.name, column);
    if (state === 'ignored') {
      return (
        <>
          <Typography color="text.secondary" sx={{ mt: 1 }}>No field selected</Typography>
          <LinkButton onClick={() => onIgnore(column, false)}>Stop ignoring</LinkButton>
        </>
      );
    }
    const usedIn = columns.filter((m) => isCombinedOn(m, table.name, table.columns) && m.inputs.some((i) => i.kind === 'column' && i.sourceColumn === column));
    if (usedIn.length > 0 && !card.slot) {
      return <Typography color="text.secondary" sx={{ mt: 1, fontSize: '0.8rem' }}>Used in {usedIn.map((m) => m.targetColumn).join(', ')}</Typography>;
    }

    const choice = choices[card.key] ?? suggestion(column);
    const taken = (name: string) => columns.find((m) => m.targetColumn === name);
    return (
      <>
        <Typography sx={{ color: 'success.main', fontSize: '0.75rem' }}>import into this column:</Typography>
        <TextField select
size="small"
value={choice}
onChange={(e) => setChoices({ ...choices, [card.key]: e.target.value })}
sx={{ my: 0.5, minWidth: 170 }}
          slotProps={{ select: { displayEmpty: true } }}
        >
          <MenuItem value=""><em>Choose a field</em></MenuItem>
          {targets.map((t) => {
            const from = taken(t.name);
            return (
              <MenuItem key={t.name} value={t.name}>
                {t.name}{t.required ? ' *' : ''}
                {from && <Typography component="span" color="text.secondary" sx={{ fontSize: '0.75rem', ml: 1 }}>now from {from.inputs.map((i) => describeInput(i, table.name)).join(' + ')}</Typography>}
              </MenuItem>
            );
          })}
        </TextField>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'center' }}>
          <Button size="small" variant="contained" disabled={!choice} onClick={() => { onMatch(column, choice, !!card.owned); setChoices({ ...choices, [card.key]: '' }); }}>Save</Button>
          {card.slot ? <LinkButton onClick={() => onSlots(column, -1)}>Remove</LinkButton> : <LinkButton onClick={() => onIgnore(column, true)}>Skip</LinkButton>}
        </Stack>
      </>
    );
  }

  // Rows the row filters leave out stay in view, greyed, so the effect of a filter can be checked against the source.
  const left = (data: PreviewData | undefined, r: number) => data?.table === table.name && data.offset === table.offset && data.kept[r] === false;
  const leftOut = { opacity: 0.4, bgcolor: '#f4f4f5' };
  const rowTitle = (data: PreviewData | undefined, r: number) => (left(data, r) ? 'Left out by the row filters' : undefined);

  const span = cards.length;
  return (
    <Box sx={{ overflowX: 'auto', border: '1px solid #dcdfe6' }}>
      <Table size="small" sx={{ '& td, & th': { px: 1 } }}>
        <TableHead>
          <TableRow>{cards.map((card) => <TableCell key={card.key} sx={{ ...cell, bgcolor: '#f4f4f5' }}>{header(card)}</TableCell>)}</TableRow>
        </TableHead>
        <TableBody>
          <TableRow>{cards.map((card) => <TableCell key={card.key} sx={{ ...cell, verticalAlign: 'middle', py: 1.5 }}>{control(card)}</TableCell>)}</TableRow>

          <Band span={span} title="Incoming Data" help="The retrieve's rows exactly as the source has them." />
          {table.rows.map((row, r) => (
            // Source rows have no id, so the position in the table is the key.
            // eslint-disable-next-line react/no-array-index-key
            <TableRow key={table.offset + r} title={rowTitle(current, r)} sx={left(current, r) ? leftOut : undefined}>
              {cards.map((card) => <TableCell key={card.key} sx={cell}>{card.column === null ? '' : row[columnIndex.get(card.column)!]}</TableCell>)}
            </TableRow>
          ))}

          <Band span={span} title="Mapped Data" help="What the mapping on screen, saved or not, makes of the same rows." />
          {table.rows.map((_, r) => (
            // eslint-disable-next-line react/no-array-index-key
            <TableRow key={table.offset + r} title={rowTitle(current, r)} sx={left(current, r) ? leftOut : undefined}>
              {cards.map((card) => {
                const value = cellOf(current, r, card.target);
                return <TableCell key={card.key} sx={cell}><Value text={value?.value} error={value?.error} /></TableCell>;
              })}
            </TableRow>
          ))}

          <Band span={span} title="Previously Saved Data" help="What the latest saved version of this header map makes of the same rows." />
          {!saved?.version ? (
            <TableRow><TableCell colSpan={span} sx={{ ...cell, color: 'text.secondary' }}>Nothing saved yet.</TableCell></TableRow>
          ) : table.rows.map((_, r) => (
            // eslint-disable-next-line react/no-array-index-key
            <TableRow key={table.offset + r} title={rowTitle(previous, r)} sx={left(previous, r) ? leftOut : undefined}>
              {cards.map((card) => {
                const value = cellOf(previous, r, savedTarget(card));
                return <TableCell key={card.key} sx={{ ...cell, bgcolor: '#fafafb' }}><Value text={value?.value} error={value?.error} /></TableCell>;
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
