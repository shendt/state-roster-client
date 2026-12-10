import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import CloseIcon from '@mui/icons-material/Close';
import { useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { MappingInput, RulesetSummary, TargetColumnMapping, TargetField } from '../../react-query/apiTypes';
import { useApi, usePreview } from '../../react-query/RosterQuery';
import { columnInput, describeInput } from '../../utils/mappingUtils';
import { rulesetName } from '../../utils/rulesetUtils';
import { mono } from '../Style/textStyles';
import LinkButton from '../Widgets/LinkButton';
import ChooseRulesetDialog from './ChooseRulesetDialog';

const PREVIEW_ROWS = 5;

function move<T> (list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export interface EditTarget {
  /** The mapping being edited, or a new one to start from. */
  mapping: TargetColumnMapping;
  /** The target the mapping had when the dialog opened; null for a new mapping. */
  original: string | null;
}

interface Props {
  edit: EditTarget;
  table: string;
  tableColumns: string[];
  captureId: number;
  offset: number;
  columns: TargetColumnMapping[];
  targets: TargetField[];
  /** Values the Add and Edit Ruleset dialogs test rules on, and the state they came from. */
  sampleValues: string[];
  sampleStateCode: string;
  onApply: (mapping: TargetColumnMapping, original: string | null) => void;
  onRemove: (target: string) => void;
  onClose: () => void;
}

/** Edits one target field's mapping: the inputs it reads and the rulesets run on them. */
export default function TargetEditDialog ({ edit, table, tableColumns, captureId, offset, columns, targets, sampleValues, sampleStateCode, onApply, onRemove, onClose }: Props) {
  renderLog('TargetEditDialog');
  const [target, setTarget] = useState(edit.mapping.targetColumn);
  const [inputs, setInputs] = useState<MappingInput[]>(edit.mapping.inputs);
  const [rulesetIds, setRulesetIds] = useState<number[]>(edit.mapping.rulesetIds);
  const [choosing, setChoosing] = useState(false);
  const rulesets = useApi<RulesetSummary[]>('/rulesets?summary=true');

  const draft: TargetColumnMapping = { targetColumn: target, inputs, rulesetIds };
  const usable = target !== '' && inputs.some((i) => (i.kind === 'column' ? !!i.sourceColumn : !!i.manualValue));
  const preview = usePreview(usable ? [draft] : null, captureId, table, offset, PREVIEW_ROWS);
  const replaces = target !== edit.original && columns.some((m) => m.targetColumn === target);

  const setInput = (index: number, input: MappingInput) => setInputs(inputs.map((x, i) => (i === index ? input : x)));

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' }}>{edit.original ? `Edit ${edit.original}` : 'Add combined column'}</DialogTitle>
      <DialogContent>
        <TextField select label="WeVote field" value={target} onChange={(e) => setTarget(e.target.value)} sx={{ mt: 1, minWidth: 280 }} size="small">
          {targets.map((t) => <MenuItem key={t.name} value={t.name}>{t.name}{t.required ? ' *' : ''}</MenuItem>)}
        </TextField>
        {replaces && <Alert severity="warning" sx={{ mt: 1 }}>{target} is already mapped. Applying replaces that mapping.</Alert>}

        <Typography variant="h3" sx={{ mt: 3, mb: 1 }}>Read from</Typography>
        {inputs.map((input, i) => (
          // Inputs have no id and can repeat, and their order is the point, so the index is the key.
          // eslint-disable-next-line react/no-array-index-key
          <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <TextField select
size="small"
value={input.kind}
sx={{ width: 130 }}
              onChange={(e) => setInput(i, e.target.value === 'manual' ? { kind: 'manual', sourceTable: null, sourceColumn: null, manualValue: '', rulesetIds: input.rulesetIds } : { ...columnInput(''), rulesetIds: input.rulesetIds })}
            >
              <MenuItem value="column">Column</MenuItem>
              <MenuItem value="manual">Typed value</MenuItem>
            </TextField>
            {input.kind === 'manual' && (
              <TextField size="small" placeholder="Value, used as typed" value={input.manualValue ?? ''} sx={{ flex: 1 }} onChange={(e) => setInput(i, { ...input, manualValue: e.target.value })} />
            )}
            {input.kind === 'column' && (input.sourceTable === null || input.sourceTable === table) && (
              <TextField select size="small" value={input.sourceColumn ?? ''} sx={{ flex: 1 }} onChange={(e) => setInput(i, { ...input, sourceTable: null, sourceColumn: e.target.value })}>
                {tableColumns.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
            )}
            {input.kind === 'column' && input.sourceTable !== null && input.sourceTable !== table && (
              <Typography sx={{ flex: 1, ...mono }}>{describeInput(input, table)} (another table, reads empty here)</Typography>
            )}
            {input.rulesetIds.length > 0 && <Typography color="text.secondary" sx={{ fontSize: '0.75rem' }}>{input.rulesetIds.length === 1 ? '1 input ruleset' : `${input.rulesetIds.length} input rulesets`}</Typography>}
            <IconButton size="small" aria-label="Move up" onClick={() => setInputs(move(inputs, i, i - 1))} disabled={i === 0}><ArrowUpwardIcon fontSize="small" /></IconButton>
            <IconButton size="small" aria-label="Move down" onClick={() => setInputs(move(inputs, i, i + 1))} disabled={i === inputs.length - 1}><ArrowDownwardIcon fontSize="small" /></IconButton>
            <IconButton size="small" aria-label="Remove" onClick={() => setInputs(inputs.filter((_, x) => x !== i))}><CloseIcon fontSize="small" /></IconButton>
          </Stack>
        ))}
        <Stack direction="row" spacing={1}>
          <Button size="small" onClick={() => setInputs([...inputs, columnInput('')])}>Add column</Button>
          <Button size="small" onClick={() => setInputs([...inputs, { kind: 'manual', sourceTable: null, sourceColumn: null, manualValue: '', rulesetIds: []}])}>Add typed value</Button>
        </Stack>

        <Typography variant="h3" sx={{ mt: 3, mb: 1 }}>Rulesets</Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography color={rulesetIds.length ? 'text.primary' : 'text.secondary'}>
            {rulesetIds.length ? rulesetIds.map((id) => rulesetName(rulesets.data, id)).join(' → ') : 'None. The value is used as read.'}
          </Typography>
          <LinkButton onClick={() => setChoosing(true)}>Change</LinkButton>
        </Stack>
        {inputs.length > 1 && rulesetIds.length === 0 && (
          <Typography color="warning.main" sx={{ fontSize: '0.8rem', mt: 0.5 }}>The inputs are joined with no space between them. Add a ruleset that joins them.</Typography>
        )}

        <Typography variant="h3" sx={{ mt: 3, mb: 1 }}>Result for the rows on screen</Typography>
        {!usable && <Typography color="text.secondary">Pick a field and something to read.</Typography>}
        {usable && preview.error && <Alert severity="error">{preview.error.message}</Alert>}
        {usable && preview.data && (
          <Box component="ol" sx={{ m: 0, pl: 3 }}>
            {preview.data.rows.map((row, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i}>
                {row[0]?.error ? <Typography color="error" sx={{ fontSize: '0.85rem' }}>{row[0].error}</Typography> :
                <Typography sx={{ fontSize: '0.85rem', whiteSpace: 'pre-wrap' }}>{row[0]?.value || <Typography component="span" color="text.secondary" sx={{ fontSize: 'inherit' }}>(empty)</Typography>}</Typography>}
              </li>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        {edit.original && <Button color="error" onClick={() => { onRemove(edit.original!); onClose(); }} sx={{ mr: 'auto' }}>Remove mapping</Button>}
        <Button variant="contained" disabled={!usable} onClick={() => { onApply(draft, edit.original); onClose(); }}>Apply</Button>
        <Button onClick={onClose}>Cancel</Button>
      </DialogActions>
      {choosing && <ChooseRulesetDialog target={target} rulesetIds={rulesetIds} sampleValues={sampleValues} sampleStateCode={sampleStateCode} onSave={setRulesetIds} onClose={() => setChoosing(false)} />}
    </Dialog>
  );
}
