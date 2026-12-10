// rulesetUtils.ts
// The ruleset dialogs' list and row logic, kept out of the components so it can be tested on its own.
import type { RulesetSummary, SampleResult } from '../react-query/apiTypes';

/** A row of the ruleset dialog's sample data table. result is null until the rules are processed; custom rows were typed in. */
export interface SampleRow { id: number; before: string; result: SampleResult | null; custom: boolean }

/** An id no row uses. Rows can be reordered, so the last row's id is not always the highest. */
export function nextId (rows: { id: number }[]): number {
  return Math.max(0, ...rows.map((row) => row.id)) + 1;
}

/**
 * Moves the row with fromId to where the row with toId is. below says whether the pointer is in the lower half of
 * that row: a row only moves once the pointer crosses the middle, so rows of different heights don't swap back
 * and forth. Returns the same array when nothing moves.
 */
export function moveRow<T extends { id: number }> (rows: T[], fromId: number, toId: number, below: boolean): T[] {
  const from = rows.findIndex((row) => row.id === fromId);
  const to = rows.findIndex((row) => row.id === toId);
  if (from < 0 || to < 0 || from === to) return rows;
  if ((from < to && !below) || (from > to && below)) return rows;
  const moved = [...rows];
  moved.splice(to, 0, ...moved.splice(from, 1));
  return moved;
}

/** Puts values in place of the imported samples, first, and keeps the typed ones after them, all with unused ids. */
export function replaceImported (samples: SampleRow[], values: string[]): SampleRow[] {
  const typed = samples.filter((sample) => sample.custom);
  const first = nextId(typed);
  return [...values.map((before, i) => ({ id: first + i, before, result: null, custom: false })), ...typed];
}

/** Every value of the chosen columns, in row order and then column order, each once. Missing cells count as empty. */
export function columnValues (table: { columns: string[]; rows: (string | null)[][] }, columns: string[]): string[] {
  return [...new Set(columns.flatMap((column) => {
    const index = table.columns.indexOf(column);
    return index < 0 ? [] : table.rows.map((row) => row[index] ?? '');
  }))];
}

/** The ruleset's name, or a note when the list no longer has it. */
export function rulesetName (rulesets: RulesetSummary[] | undefined, rulesetId: number): string {
  return rulesets?.find((r) => r.rulesetId === rulesetId)?.name ?? `Ruleset ${rulesetId}`;
}

/** A ruleset listed in the Rulesets and Choose Ruleset dialogs. missing is true for a chosen id the API no longer has. */
export interface ListedRuleset extends RulesetSummary { missing: boolean }

/**
 * The rulesets the dialog lists. chosen is null when only browsing: then every matching ruleset, by name. When
 * choosing, the chosen ones come first, in the order they run, archived or deleted, then the others that match.
 * Archived ones match only when showArchived is on.
 */
export function listedRulesets (all: RulesetSummary[], chosen: number[] | null, search: string, showArchived: boolean): ListedRuleset[] {
  const wanted = search.trim().toLowerCase();
  const matching = (r: RulesetSummary) => (r.isActive || showArchived) && r.name.toLowerCase().includes(wanted);
  const others = all.filter((r) => matching(r) && !chosen?.includes(r.rulesetId))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => ({ ...r, missing: false }));
  if (chosen === null) return others;
  const first = chosen.map((id) => {
    const found = all.find((r) => r.rulesetId === id);
    return found ? { ...found, missing: false } : { rulesetId: id, name: rulesetName(all, id), isActive: false, missing: true };
  });
  return [...first, ...others];
}
