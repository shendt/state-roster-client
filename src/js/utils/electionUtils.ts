// electionUtils.ts
// Elections a retrieve shows, and the mapping groups they can be built with.
import type { Election, MappingGroup, MappingVersion } from '../react-query/apiTypes';

/** True for the query keys of election lists: /elections... and /captures/{id}/elections. */
export function isElectionList (key: unknown): boolean {
  return String(key).startsWith('/elections') || /^\/captures\/\d+\/elections$/.test(String(key));
}

/** The ids still listed, in list order, so an election dropped by a rediscovery also leaves the selection. */
export function selectedIn (elections: Election[], selectedIds: number[]): number[] {
  return elections.filter((e) => selectedIds.includes(e.electionId)).map((e) => e.electionId);
}

/** A choice in an election's mapping group picker. Disabled ones are shown but can't be picked. */
export interface GroupChoice { value: string; label: string; disabled: boolean }

/**
 * The groups an election's picker offers: the election's state's groups, plus its current group when that is
 * another state's (inherited through a shared series), missing, or not loaded yet, so the picker never shows blank.
 * groups is undefined while loading.
 */
export function groupChoices (groups: MappingGroup[] | undefined, election: Election): GroupChoice[] {
  const current = election.mappingGroupId;
  const choices = (groups ?? [])
    .filter((g) => g.stateCode === election.stateCode || g.mappingGroupId === current)
    .map((g) => {
      const otherState = g.stateCode !== election.stateCode;
      let label = g.name;
      if (otherState) label += ` (${g.stateCode}, inherited from its series)`;
      if (g.latestVersion === null) label += ' (nothing saved yet)';
      return { value: String(g.mappingGroupId), label, disabled: g.latestVersion === null || otherState };
    });
  if (current !== null && !choices.some((c) => c.value === String(current))) {
    choices.push({ value: String(current), label: groups ? `Group ${current} (deleted)` : `Group ${current}`, disabled: true });
  }
  return choices;
}

/** "version N" for the mapping version a run was built with, or null when the run has none or the versions aren't loaded. */
export function versionLabel (versions: MappingVersion[] | undefined, mappingVersionId: number | null): string | null {
  const found = versions?.find((v) => v.mappingVersionId === mappingVersionId);
  return found ? `version ${found.version}` : null;
}

/** How a run names the group that built it: built-in for none, the group's name, or null while the groups load. */
export function groupLabel (groups: MappingGroup[] | undefined, mappingGroupId: number | null): string | null {
  if (mappingGroupId === null) return 'built-in';
  if (!groups) return null;
  return groups.find((g) => g.mappingGroupId === mappingGroupId)?.name ?? `group ${mappingGroupId} (deleted)`;
}
