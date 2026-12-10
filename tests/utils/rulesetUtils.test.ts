import { describe, expect, it } from 'vitest';
import type { RulesetSummary } from '../../src/js/react-query/apiTypes';
import { columnValues, listedRulesets, moveRow, nextId, replaceImported, rulesetName, type SampleRow } from '../../src/js/utils/rulesetUtils';

const rows = (...ids: number[]) => ids.map((id) => ({ id }));
const order = (list: { id: number }[]) => list.map((row) => row.id);
const sample = (id: number, before: string, custom: boolean): SampleRow => ({ id, before, result: null, custom });

describe('nextId', () => {
  it('starts at 1', () => {
    expect(nextId([])).toBe(1);
  });

  it('is one past the highest id, wherever that row is', () => {
    // After a drag the newest rule is no longer last.
    expect(nextId(rows(3, 1, 2))).toBe(4);
  });
});

describe('moveRow', () => {
  it('moves a row up once the pointer is in the upper half of the row above', () => {
    expect(order(moveRow(rows(1, 2, 3), 3, 1, false))).toEqual([3, 1, 2]);
  });

  it('moves a row down once the pointer is in the lower half of the row below', () => {
    expect(order(moveRow(rows(1, 2, 3), 1, 2, true))).toEqual([2, 1, 3]);
  });

  it('waits for the pointer to cross the middle, so rows do not swap back and forth', () => {
    const list = rows(1, 2, 3);
    expect(moveRow(list, 1, 2, false)).toBe(list);
    expect(moveRow(list, 3, 2, true)).toBe(list);
  });

  it('leaves the rows alone over the dragged row itself or an unknown id', () => {
    const list = rows(1, 2);
    expect(moveRow(list, 1, 1, true)).toBe(list);
    expect(moveRow(list, 9, 1, true)).toBe(list);
  });
});

describe('replaceImported', () => {
  it('puts the new values first and keeps the typed ones after them', () => {
    const result = replaceImported([sample(1, 'old', false), sample(2, 'typed', true)], ['a', 'b']);
    expect(result.map((s) => [s.before, s.custom])).toEqual([['a', false], ['b', false], ['typed', true]]);
  });

  it('gives every row a different id, and the next added row an unused one', () => {
    // The bug this guards: a typed row with a low id ends up last, so "last id + 1" collided with an imported row.
    const result = replaceImported([sample(1, 'x', false), sample(2, 'x', false), sample(3, 'x', false), sample(4, 'typed', true)], ['a', 'b', 'c', 'd', 'e']);
    const ids = result.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(nextId(result));
  });

  it('clears the results, since they were for the old values', () => {
    const typed = { ...sample(1, 'typed', true), result: { value: 'T', error: null } };
    expect(replaceImported([typed], ['a'])[0].result).toBeNull();
  });
});

describe('columnValues', () => {
  const table = { columns: ['first', 'last'], rows: [['Ann', 'Lee'], ['Bo', null], ['Ann', 'Ng']]};

  it('reads one column in row order, each value once', () => {
    expect(columnValues(table, ['first'])).toEqual(['Ann', 'Bo']);
  });

  it('reads several columns one after another, and counts a missing cell as empty', () => {
    expect(columnValues(table, ['first', 'last'])).toEqual(['Ann', 'Bo', 'Lee', '', 'Ng']);
  });

  it('skips a column the table does not have', () => {
    expect(columnValues(table, ['middle'])).toEqual([]);
  });
});

describe('listedRulesets', () => {
  const all: RulesetSummary[] = [
    { rulesetId: 1, name: 'Trim', isActive: true },
    { rulesetId: 2, name: 'Lower', isActive: true },
    { rulesetId: 3, name: 'Old trim', isActive: false },
  ];
  const ids = (list: RulesetSummary[]) => list.map((r) => r.rulesetId);

  it('browsing lists active rulesets by name, and archived ones only when asked', () => {
    expect(ids(listedRulesets(all, null, '', false))).toEqual([2, 1]);
    expect(ids(listedRulesets(all, null, '', true))).toEqual([2, 3, 1]);
  });

  it('searches names without regard to case or surrounding spaces', () => {
    expect(ids(listedRulesets(all, null, '  TRIM ', true))).toEqual([3, 1]);
  });

  it('choosing lists the chosen ones first, in run order, even archived ones, then the rest', () => {
    expect(ids(listedRulesets(all, [3, 1], '', false))).toEqual([3, 1, 2]);
  });

  it('marks a chosen id the API no longer has as missing, so it gets no Edit', () => {
    const [deleted] = listedRulesets(all, [9], '', false);
    expect(deleted).toEqual({ rulesetId: 9, name: 'Ruleset 9', isActive: false, missing: true });
    expect(listedRulesets(all, [1], '', false)[0].missing).toBe(false);
  });
});

describe('rulesetName', () => {
  it('names a listed ruleset, and notes one the list lacks', () => {
    expect(rulesetName([{ rulesetId: 1, name: 'Trim', isActive: true }], 1)).toBe('Trim');
    expect(rulesetName(undefined, 4)).toBe('Ruleset 4');
  });
});
