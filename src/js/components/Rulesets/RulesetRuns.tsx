import { Box, Button, Typography } from '@mui/material';
import styled from 'styled-components';
import { renderLog } from '../../common/utils/logging';
import type { Run } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { minuteOf } from '../../utils/timeAndSizeFormat';
import { textSecondary } from '../Style/consoleTheme';
import { SectionHeading } from '../Style/dialogStyles';
import Pending from '../Widgets/Pending';

/**
 * The latest runs whose candidates a ruleset helped build. Each opens its run's page in a new tab, so leaving
 * never loses unsaved edits in the ruleset dialog or the header mapping page it was opened from.
 */
export default function RulesetRuns ({ rulesetId }: { rulesetId: number }) {
  renderLog('RulesetRuns');
  const runs = useApi<Run[]>(`/rulesets/${rulesetId}/runs`);

  return (
    <>
      <SectionHeading>Recent executions of these Rules</SectionHeading>
      {!runs.data && <Pending query={runs} />}
      {runs.data?.length === 0 && <NoRuns>No run has used this ruleset yet.</NoRuns>}
      <RunList>
        {runs.data?.map((r) => (
          <Button key={r.runId} variant="outlined" size="small" href={`/runs/${r.runId}`} target="_blank" rel="noreferrer">
            Run {r.runId}: {r.stateCode} {r.electionDate} {r.electionType}
            <RunTime>{minuteOf(r.createdAt)}</RunTime>
          </Button>
        ))}
      </RunList>
    </>
  );
}

const NoRuns = styled(Typography)`
  color: ${textSecondary};
  font-size: 0.85rem;
`;

const RunList = styled(Box)`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
`;

const RunTime = styled('span')`
  margin-left: 8px;
  color: ${textSecondary};
`;
