// mappingUtils.ts
// The mapping screen works per source column, as the wireframe does; the API stores a mapping per target
// field (TargetColumnMapping: inputs plus the rulesets run on them). These helpers translate between the two.
import type { IgnoredColumn, MappingInput, RowFilter, RowFilterOperator, SourceTable, TargetColumnMapping } from '../react-query/apiTypes';

export type ColumnState = 'unmatched' | 'ignored' | 'matched';

// An input with no table reads the column from whichever table the row comes from.
const inTable = (sourceTable: string | null, table: string) => sourceTable === null || sourceTable === table;

// The screen saves columns without a table, so one mapping covers every table with the same columns (CO's primary
// and general lists) and still fits the next retrieve when a sheet name changes (2026PrimaryCandidateList). A version
// maps each target once, so naming the table would leave the other tables unmappable. Naming a table is kept for
// reading a column from another table, which the screen does not do yet.
export function columnInput (column: string): MappingInput {
  return { kind: 'column', sourceTable: null, sourceColumn: column, manualValue: null, rulesetIds: []};
}

export function readsColumn (input: MappingInput, table: string, column: string): boolean {
  return input.kind === 'column' && input.sourceColumn === column && inTable(input.sourceTable, table);
}

/** True when the target is filled from this one column alone, which the screen shows on the column's own card. */
export function isSoleColumn (mapping: TargetColumnMapping, table: string, column: string): boolean {
  return mapping.inputs.length === 1 && readsColumn(mapping.inputs[0], table, column);
}

/** The column a target reads on its own, so the screen can put the target on that column's card. */
export function soleColumnOf (mapping: TargetColumnMapping, table: string): string | null {
  const [input] = mapping.inputs;
  return mapping.inputs.length === 1 && input.kind === 'column' && input.sourceColumn && inTable(input.sourceTable, table) ? input.sourceColumn : null;
}

/** Targets the screen shows as combined cards on this table: several inputs, or a typed value, rather than one of its columns. */
export function isCombinedOn (mapping: TargetColumnMapping, table: string, tableColumns: string[]): boolean {
  if (soleColumnOf(mapping, table) !== null) return false;
  const columns = mapping.inputs.filter((i) => i.kind === 'column');
  // A mapping of typed values alone (State = "CO") applies to every table's rows.
  return columns.length === 0 || columns.some((i) => i.sourceTable === table || (i.sourceTable === null && tableColumns.includes(i.sourceColumn ?? '')));
}

export function isIgnored (ignored: IgnoredColumn[], table: string, column: string): boolean {
  return ignored.some((c) => c.sourceColumn === column && inTable(c.sourceTable, table));
}

export function columnState (columns: TargetColumnMapping[], ignored: IgnoredColumn[], table: string, column: string): ColumnState {
  if (columns.some((m) => m.inputs.some((i) => readsColumn(i, table, column)))) return 'matched';
  return isIgnored(ignored, table, column) ? 'ignored' : 'unmatched';
}

/** Fills the target from this column alone, replacing whatever filled it before. A target keeps its rulesets when it already read this column. */
export function matchColumn (columns: TargetColumnMapping[], target: string, table: string, column: string): TargetColumnMapping[] {
  const current = columns.find((m) => m.targetColumn === target);
  const mapping = current && isSoleColumn(current, table, column) ? current : { targetColumn: target, inputs: [columnInput(column)], rulesetIds: []};
  return putMapping(columns, mapping, null);
}

/** Adds or replaces a target's mapping. previous is the target the mapping had before an edit renamed it, which is removed. */
export function putMapping (columns: TargetColumnMapping[], mapping: TargetColumnMapping, previous: string | null): TargetColumnMapping[] {
  const others = columns.filter((m) => m.targetColumn !== mapping.targetColumn && m.targetColumn !== previous);
  return [...others, mapping];
}

export function removeTarget (columns: TargetColumnMapping[], target: string): TargetColumnMapping[] {
  return columns.filter((m) => m.targetColumn !== target);
}

/** Ignores the column, like a match, in every table that has it. */
export function setIgnored (ignored: IgnoredColumn[], table: string, column: string, on: boolean): IgnoredColumn[] {
  const others = ignored.filter((c) => !(c.sourceColumn === column && inTable(c.sourceTable, table)));
  return on ? [...others, { sourceTable: null, sourceColumn: column }] : others;
}

/** "No ruleset selected", "1 ruleset applied" or "N rulesets applied", for the target's own rulesets. */
export function rulesetsLabel (mapping: TargetColumnMapping): string {
  const n = mapping.rulesetIds.length;
  if (n === 0) return 'No ruleset selected';
  return n === 1 ? '1 ruleset applied' : `${n} rulesets applied`;
}

/** The on-screen rows of the first column the mapping reads, as sample values for the ruleset dialog. */
export function sampleValues (table: SourceTable, mapping: TargetColumnMapping): string[] {
  const input = mapping.inputs.find((i) => i.kind === 'column' && i.sourceColumn && inTable(i.sourceTable, table.name));
  const index = input ? table.columns.indexOf(input.sourceColumn!) : -1;
  return index < 0 ? [] : table.rows.map((row) => row[index] ?? '');
}

export function describeInput (input: MappingInput, table: string): string {
  if (input.kind === 'manual') return `"${input.manualValue ?? ''}"`;
  return input.sourceTable && input.sourceTable !== table ? `${input.sourceTable}: ${input.sourceColumn}` : input.sourceColumn ?? '';
}

/** Comparable text of a mapping, to tell whether the screen has unsaved changes. Order does not matter to the API, except a filter list's. */
export function mappingKey (columns: TargetColumnMapping[], ignored: IgnoredColumn[], filters: RowFilter[]): string {
  const sortedColumns = [...columns].sort((a, b) => a.targetColumn.localeCompare(b.targetColumn));
  const sortedIgnored = [...ignored].sort((a, b) => `${a.sourceTable}\u0000${a.sourceColumn}`.localeCompare(`${b.sourceTable}\u0000${b.sourceColumn}`));
  return JSON.stringify([sortedColumns, sortedIgnored, filters]);
}

// Like matches and ignores, a filter is saved without a table, so it applies to every table that has its column.
export function columnFilter (column: string): RowFilter {
  return { sourceTable: null, sourceColumn: column, operator: 'not_empty', value: null };
}

/** Why a filter can't be saved yet, or null. "is" and "is not" may test for an empty value. */
export function filterProblem (filter: RowFilter, operators: RowFilterOperator[]): string | null {
  const op = operators.find((o) => o.name === filter.operator);
  if (!filter.sourceColumn) return 'Choose a column for each row filter.';
  if (op?.needsValue && !['equals', 'not_equals'].includes(op.name) && !(filter.value ?? '').trim()) return `The row filter on ${filter.sourceColumn} needs a value.`;
  return null;
}
