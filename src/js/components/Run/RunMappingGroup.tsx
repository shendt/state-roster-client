import { renderLog } from '../../common/utils/logging';
import type { MappingGroup, MappingVersion } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { groupLabel, versionLabel } from '../../utils/electionUtils';

/** The mapping group and version a run's candidates were built with, as "WV candidates, version 3". */
export default function RunMappingGroup ({ mappingGroupId, mappingVersionId }: { mappingGroupId: number; mappingVersionId: number | null }) {
  renderLog('RunMappingGroup');
  const groups = useApi<MappingGroup[]>('/groups');
  const versions = useApi<MappingVersion[]>(`/groups/${mappingGroupId}/versions`);
  // Until the groups load the name is unknown; if they fail to load, the id is all there is.
  const name = groupLabel(groups.data, mappingGroupId) ?? (groups.error ? `group ${mappingGroupId}` : '…');
  const version = versionLabel(versions.data, mappingVersionId);
  return <>{version ? `${name}, ${version}` : name}</>;
}
