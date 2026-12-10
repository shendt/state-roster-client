import { describe, expect, it } from 'vitest';
import type { Election, MappingGroup, MappingVersion } from '../../src/js/react-query/apiTypes';
import { groupChoices, groupLabel, isElectionList, selectedIn, versionLabel } from '../../src/js/utils/electionUtils';

const election = (electionId: number, mappingGroupId: number | null = null): Election => ({
  electionId,
  stateCode: 'WV',
  electionDate: '2026-11-03',
  sourceElectionId: String(19000 + electionId),
  electionType: 'GENERAL',
  electionName: `Election ${electionId}`,
  seriesKey: 'wv:general',
  mappingGroupId,
  mappingGroupSource: mappingGroupId === null ? null : 'assigned',
  firstCaptureId: 1,
  lastCaptureId: 1,
  createdAt: '2026-12-10T00:00:00Z',
  updatedAt: '2026-12-10T00:00:00Z',
});

const group = (mappingGroupId: number, name: string, stateCode = 'WV', latestVersion: number | null = 1): MappingGroup => ({
  mappingGroupId,
  name,
  stateCode,
  year: null,
  electionType: null,
  party: null,
  description: null,
  createdAt: '2026-12-10T00:00:00Z',
  updatedAt: '2026-12-10T00:00:00Z',
  latestVersion,
});

describe('isElectionList', () => {
  it('matches every list of elections, so a change refreshes them all', () => {
    expect(isElectionList('/elections?state=WV')).toBe(true);
    expect(isElectionList('/captures/12/elections')).toBe(true);
  });

  it('leaves other queries alone', () => {
    expect(isElectionList('/captures/12')).toBe(false);
    expect(isElectionList('/captures/12/tables?limit=0')).toBe(false);
    expect(isElectionList('/groups')).toBe(false);
  });
});

describe('selectedIn', () => {
  it('keeps list order and drops ids no longer listed', () => {
    expect(selectedIn([election(1), election(2), election(3)], [3, 9, 1])).toEqual([1, 3]);
  });
});

describe('groupChoices', () => {
  const groups = [group(1, 'WV candidates'), group(2, 'WA candidates', 'WA'), group(3, 'WV draft', 'WV', null)];
  const values = (choices: { value: string }[]) => choices.map((c) => c.value);

  it("offers the election's state's groups, greying out one with nothing saved", () => {
    const choices = groupChoices(groups, election(1));
    expect(values(choices)).toEqual(['1', '3']);
    expect(choices.find((c) => c.value === '3')).toMatchObject({ label: 'WV draft (nothing saved yet)', disabled: true });
  });

  it("shows another state's group the election inherited, but won't let it be picked", () => {
    const inherited = groupChoices(groups, election(1, 2)).find((c) => c.value === '2');
    expect(inherited).toEqual({ value: '2', label: 'WA candidates (WA, inherited from its series)', disabled: true });
  });

  it('never leaves the picker blank: a deleted group, or one not loaded yet, still shows', () => {
    expect(groupChoices(groups, election(1, 9)).at(-1)).toEqual({ value: '9', label: 'Group 9 (deleted)', disabled: true });
    expect(groupChoices(undefined, election(1, 1))).toEqual([{ value: '1', label: 'Group 1', disabled: true }]);
  });
});

describe('groupLabel', () => {
  const groups = [group(1, 'WV candidates')];

  it('names the group, or says built-in for none', () => {
    expect(groupLabel(groups, 1)).toBe('WV candidates');
    expect(groupLabel(groups, null)).toBe('built-in');
    expect(groupLabel(undefined, null)).toBe('built-in');
  });

  it('is null while the groups load, so the page does not flash an id', () => {
    expect(groupLabel(undefined, 1)).toBeNull();
  });

  it('notes a group that has since been deleted', () => {
    expect(groupLabel(groups, 7)).toBe('group 7 (deleted)');
  });
});

describe('versionLabel', () => {
  const version = (mappingVersionId: number, n: number): MappingVersion => ({
    mappingVersionId, mappingGroupId: 1, version: n, captureId: null, savedBy: 'dennis', note: null, createdAt: '2026-12-10T00:00:00Z',
  });
  const versions = [version(11, 1), version(14, 2)];

  it("names the group's own version number, not the database id", () => {
    expect(versionLabel(versions, 14)).toBe('version 2');
  });

  it('is null for a run made before versions were recorded, or while the versions load', () => {
    expect(versionLabel(versions, null)).toBeNull();
    expect(versionLabel(undefined, 14)).toBeNull();
  });
});
