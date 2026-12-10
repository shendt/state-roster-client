import { Alert, Box, Button, FormControlLabel, Radio, RadioGroup, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import numberWithCommas from '../../common/utils/numberWithCommas';
import type { CaptureTables, IgnoredColumn, MappingGroup, MappingSnapshot, RowFilter, RowFilterOperator, TargetColumnMapping, TargetField } from '../../react-query/apiTypes';
import { useApi, usePreview } from '../../react-query/RosterQuery';
import { columnFilter, columnInput, columnState, filterProblem, mappingKey, matchColumn, putMapping, removeTarget, sampleValues, setIgnored as withIgnored } from '../../utils/mappingUtils';
import { setShowRulesetModal } from '../Navigation/AppModals';
import ConfirmDialog, { type Confirm } from '../Widgets/ConfirmDialog';
import LinkButton from '../Widgets/LinkButton';
import Pager from '../Widgets/Pager';
import Pending from '../Widgets/Pending';
import ChooseRulesetDialog from './ChooseRulesetDialog';
import HistoryDialog from './HistoryDialog';
import MappingGrid, { type ColumnFilter } from './MappingGrid';
import RowFilterPanel from './RowFilterPanel';
import SaveVersionDialog from './SaveVersionDialog';
import TargetEditDialog, { type EditTarget } from './TargetEditDialog';

const ROWS = 5;

interface Props {
  captureId: number;
  group: MappingGroup;
  structure: CaptureTables;
  targets: TargetField[];
  operators: RowFilterOperator[];
  showHistory: boolean;
  onHistoryClose: () => void;
  onDirty: (dirty: boolean) => void;
}

/** One header map's mapping, edited against one retrieve's tables. Nothing reaches the API until a version is saved. */
export default function MappingEditor ({ captureId, group, structure, targets, operators, showHistory, onHistoryClose, onDirty }: Props) {
  renderLog('MappingEditor');
  const queryClient = useQueryClient();
  const groupPath = `/groups/${group.mappingGroupId}`;
  const [openVersion, setOpenVersion] = useState<number | null>(null);
  const latest = useApi<MappingSnapshot>(`${groupPath}/mapping`);
  const opened = useApi<MappingSnapshot>(openVersion ? `${groupPath}/mapping?version=${openVersion}` : `${groupPath}/mapping`);

  // The snapshot the screen started from, so Cancel can go back to it and unsaved changes can be told apart.
  const [loaded, setLoaded] = useState<MappingSnapshot | null>(null);
  const [awaiting, setAwaiting] = useState(true);
  const [columns, setColumns] = useState<TargetColumnMapping[]>([]);
  const [ignored, setIgnored] = useState<IgnoredColumn[]>([]);
  const [filters, setFilters] = useState<RowFilter[]>([]);
  const [tableName, setTableName] = useState(structure.tables[0]?.name ?? '');
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState<ColumnFilter>('all');
  const [slots, setSlots] = useState<Record<string, Record<string, number>>>({});
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const [choosing, setChoosing] = useState<TargetColumnMapping | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  function load (snapshot: MappingSnapshot) {
    setLoaded(snapshot);
    setColumns(snapshot.columns);
    setIgnored(snapshot.ignored);
    setFilters(snapshot.filters);
    setSlots({});
  }

  // Loads a snapshot only when asked to (on open, or a version picked from history), so a refetch never wipes edits.
  useEffect(() => {
    if (awaiting && opened.data && !opened.isPlaceholderData) {
      load(opened.data);
      setAwaiting(false);
    }
  }, [awaiting, opened.data, opened.isPlaceholderData]);

  const dirty = loaded !== null && mappingKey(columns, ignored, filters) !== mappingKey(loaded.columns, loaded.ignored, loaded.filters);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const rows = useApi<CaptureTables>(`/captures/${captureId}/tables?table=${encodeURIComponent(tableName)}&offset=${offset}&limit=${ROWS}`);
  const current = usePreview(loaded ? columns : null, captureId, tableName, offset, ROWS, filters);
  const previous = usePreview(latest.data?.version ? latest.data.columns : null, captureId, tableName, offset, ROWS, latest.data?.filters);

  if (structure.tables.length === 0) return <Alert severity="warning">This retrieve&apos;s files hold no tables to map.</Alert>;
  if (!loaded) return <Pending query={opened} />;

  const table = structure.tables.find((t) => t.name === tableName)!;
  const unmatchedIn = (t: { name: string; columns: string[] }) => t.columns.filter((c) => columnState(columns, ignored, t.name, c) === 'unmatched');
  const unmatched = unmatchedIn(table);
  const matchedCount = table.columns.filter((c) => columnState(columns, ignored, table.name, c) === 'matched').length;
  const tableSlots = slots[tableName] ?? {};
  // The page of rows on screen, once loaded for this table: the sample values new rulesets are tested on.
  const shown = rows.data?.tables[0]?.name === tableName ? rows.data.tables[0] : null;
  const samplesOf = (mapping: TargetColumnMapping) => (shown ? sampleValues(shown, mapping) : []);

  // A table with any matched column feeds the mapping, so all its columns must be matched or skipped before saving.
  const inUse = structure.tables.filter((t) => t.columns.some((c) => columnState(columns, ignored, t.name, c) === 'matched')).map((t) => t.name);
  const blocking = structure.tables.filter((t) => inUse.includes(t.name) && unmatchedIn(t).length > 0);
  const missing = targets.filter((t) => t.required && !columns.some((m) => m.targetColumn === t.name));
  let blockedBecause: string | null = null;
  const badFilter = filters.map((f) => filterProblem(f, operators)).find((problem) => problem !== null);
  if (columns.length === 0) blockedBecause = 'Match at least one column before saving.';
  else if (badFilter) blockedBecause = badFilter;
  else if (blocking.length > 0) blockedBecause = `Please match or skip all columns before proceeding. Still to match: ${blocking.map((t) => `${t.name} (${unmatchedIn(t).length})`).join(', ')}.`;

  const changeSlots = (column: string, change: number) => setSlots({ ...slots, [tableName]: { ...tableSlots, [column]: Math.max(0, (tableSlots[column] ?? 0) + change) } });
  const ignore = (column: string, on: boolean) => {
    setIgnored(withIgnored(ignored, tableName, column, on));
    if (on) setSlots({ ...slots, [tableName]: { ...tableSlots, [column]: 0 } });
  };

  return (
    <>
      {openVersion && <Alert severity="info" sx={{ mb: 2 }}>Started from version {openVersion}. Saving makes it the newest version.</Alert>}
      {savedNote && <Alert severity="success" onClose={() => setSavedNote(null)} sx={{ mb: 2 }}>{savedNote}</Alert>}

      <Tabs value={tableName} onChange={(_, name) => { setTableName(name); setOffset(0); }} variant="scrollable" sx={{ mb: 1 }}>
        {structure.tables.map((t) => {
          const left = unmatchedIn(t).length;
          return <Tab key={t.name} value={t.name} label={`${t.name}${left && inUse.includes(t.name) ? ` (${left} to match)` : ''}`} />;
        })}
      </Tabs>
      <Typography color="text.secondary" sx={{ fontSize: '0.8rem', mb: 1.5 }}>
        {table.format.toUpperCase()}, {numberWithCommas(table.rowCount)} rows, {table.columns.length} columns, from {table.fetches.length === 1 ? '1 fetch' : `${table.fetches.length} fetches`}
      </Typography>

      <Alert severity="info" icon={false} sx={{ mb: 2, fontWeight: 500 }}>
        Now let&apos;s match the columns in {table.name} to WeVote&apos;s candidate fields. {matchedCount} matched columns.
        <br />
        {unmatched.length} unmatched columns.
        {unmatched.length > 0 && <> <LinkButton sx={{ fontStyle: 'italic' }} onClick={() => setIgnored(unmatched.reduce((list, c) => withIgnored(list, tableName, c, true), ignored))}>Skip all</LinkButton></>}
      </Alert>

      <RowFilterPanel
        filters={filters}
        operators={operators}
        tableColumns={table.columns}
        kept={current.data?.table === tableName && !current.isPlaceholderData ? current.data.keptCount : undefined}
        rowCount={table.rowCount}
        onChange={setFilters}
      />

      <Stack direction="row" useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <RadioGroup row value={filter} onChange={(e) => setFilter(e.target.value as ColumnFilter)}>
          <FormControlLabel value="all" control={<Radio size="small" />} label="Showing all columns" />
          <FormControlLabel value="unmapped" control={<Radio size="small" />} label="Unmapped columns" />
          <FormControlLabel value="mapped" control={<Radio size="small" />} label="Mapped columns" />
        </RadioGroup>
        <Button size="small" onClick={() => setEdit({ mapping: { targetColumn: '', inputs: [columnInput(''), columnInput('')], rulesetIds: []}, original: null })}>Add combined column</Button>
      </Stack>
      <Typography color="text.secondary" sx={{ fontSize: '0.75rem', fontStyle: 'italic', mb: 0.5 }}>Incoming header name:</Typography>

      {rows.data?.tables[0]?.name !== tableName ? <Pending query={rows} /> : (
        <MappingGrid
          table={rows.data.tables[0]}
          columns={columns}
          ignored={ignored}
          saved={latest.data ?? null}
          current={current.data}
          previous={previous.data}
          slots={tableSlots}
          filter={filter}
          targets={targets}
          onMatch={(column, target, owned) => {
            setColumns(matchColumn(columns, target, tableName, column));
            setIgnored(withIgnored(ignored, tableName, column, false));
            if (owned) changeSlots(column, -1);
          }}
          onIgnore={ignore}
          onSlots={changeSlots}
          onEdit={(mapping) => setEdit({ mapping, original: mapping.targetColumn })}
          onRulesets={setChoosing}
          onAddRule={(mapping) => setShowRulesetModal(true, { sampleValues: samplesOf(mapping), sampleStateCode: structure.stateCode })}
          onFilterRows={(column) => setFilters([...filters, columnFilter(column)])}
          onCombine={(column) => setEdit({ mapping: { targetColumn: '', inputs: [columnInput(column ?? ''), columnInput('')], rulesetIds: []}, original: null })}
          onRemove={(target) => setColumns(removeTarget(columns, target))}
        />
      )}
      {current.error && <Alert severity="error" sx={{ mt: 1 }}>{current.error.message}</Alert>}
      <Pager offset={offset} limit={ROWS} total={table.rowCount} onChange={setOffset} />

      {missing.length > 0 && (
        <Typography color="text.secondary" sx={{ fontSize: '0.8rem', mt: 2 }}>
          Required fields not mapped yet: {missing.map((t) => t.name).join(', ')}. A field the source has no column for can take a typed value from Add combined column.
        </Typography>
      )}
      {blockedBecause && <Typography sx={{ fontSize: '0.85rem', mt: 2 }}>{blockedBecause}</Typography>}
      <Stack direction="row" spacing={2} sx={{ mt: 1.5, alignItems: 'center' }}>
        <Button variant="contained" size="large" color="secondary" disabled={blockedBecause !== null || (!dirty && !openVersion)} onClick={() => setSaving(true)}>Save Header Map Version</Button>
        <Button variant="outlined" size="large" disabled={!dirty} onClick={() => load(loaded)}>Cancel</Button>
        {dirty && <Typography color="warning.main" sx={{ fontSize: '0.85rem' }}>Unsaved changes</Typography>}
        <Box sx={{ flex: 1 }} />
      </Stack>

      {edit && (
        <TargetEditDialog
          edit={edit}
          table={tableName}
          tableColumns={table.columns}
          captureId={captureId}
          offset={offset}
          columns={columns}
          targets={targets}
          sampleValues={samplesOf(edit.mapping)}
          sampleStateCode={structure.stateCode}
          onApply={(mapping, original) => setColumns(putMapping(columns, mapping, original))}
          onRemove={(target) => setColumns(removeTarget(columns, target))}
          onClose={() => setEdit(null)}
        />
      )}
      {choosing && (
        <ChooseRulesetDialog
          target={choosing.targetColumn}
          rulesetIds={choosing.rulesetIds}
          sampleValues={samplesOf(choosing)}
          sampleStateCode={structure.stateCode}
          onSave={(rulesetIds) => setColumns(putMapping(columns, { ...choosing, rulesetIds }, choosing.targetColumn))}
          onClose={() => setChoosing(null)}
        />
      )}
      {saving && (
        <SaveVersionDialog
          group={group}
          save={{ captureId, columns, ignored, filters }}
          onClose={() => setSaving(false)}
          onSaved={async (snapshot) => {
            load(snapshot);
            setOpenVersion(null);
            setSaving(false);
            setSavedNote(`Saved version ${snapshot.version?.version} of ${group.name}.`);
            await queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/groups') });
          }}
        />
      )}
      {showHistory && (
        <HistoryDialog
          group={group}
          editingVersion={openVersion ?? loaded.version?.version ?? null}
          onOpen={(version) => {
            const open = () => {
              setOpenVersion(version === group.latestVersion ? null : version);
              setAwaiting(true);
            };
            if (dirty) setConfirm({ text: `Opening version ${version} discards the changes on screen.`, action: 'Discard and open', onConfirm: open });
            else open();
          }}
          onClose={onHistoryClose}
        />
      )}
      {confirm && <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />}
    </>
  );
}
