import { Box, Button, Typography } from '@mui/material';
import { renderLog } from '../../common/utils/logging';
import type { Run } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { minuteOf } from '../../utils/timeAndSizeFormat';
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
      <Typography sx={{ fontWeight: 500, mt: 3, mb: 1 }}>Recent executions of these Rules</Typography>
      {!runs.data && <Pending query={runs} />}
      {runs.data?.length === 0 && <Typography color="text.secondary" sx={{ fontSize: '0.85rem' }}>No run has used this ruleset yet.</Typography>}
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
        {runs.data?.map((r) => (
          <Button key={r.runId} variant="outlined" size="small" sx={{ textTransform: 'none' }} href={`/runs/${r.runId}`} target="_blank" rel="noreferrer">
            Run {r.runId}: {r.stateCode} {r.electionDate} {r.electionType}
            <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>{minuteOf(r.createdAt)}</Box>
          </Button>
        ))}
      </Box>
    </>
  );
}
