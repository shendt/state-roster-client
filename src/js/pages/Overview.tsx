import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, IconButton, InputAdornment, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import Sync from '@mui/icons-material/Sync';
import styled from 'styled-components';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { renderLog } from '../common/utils/logging';
import { setShowStartRunModal } from '../components/Navigation/AppModals';
import StateRow from '../components/State/StateRow';
import PageHeader from '../components/Widgets/PageHeader';
import Pending from '../components/Widgets/Pending';
import StatusText from '../components/Widgets/StatusText';
import To from '../components/Widgets/To';
import webAppConfig from '../config';
import type { JobsData, StateSummary } from '../react-query/apiTypes';
import { useApi } from '../react-query/RosterQuery';
import { isActive, kindLabel } from '../utils/runUtils';
import { duration } from '../utils/timeAndSizeFormat';

export default function Overview () {
  renderLog('Overview');
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const states = useApi<StateSummary[]>('/states', 5000);
  const active = (useApi<JobsData>('/jobs', 2000).data?.jobs ?? []).filter(isActive).reverse();

  const needle = search.trim().toLowerCase();
  const shown = [...(states.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)).filter((s) => needle === '' || s.name.toLowerCase().includes(needle) || s.code.toLowerCase() === needle);
  const implemented = shown.filter((s) => s.implemented);
  const unimplemented = shown.filter((s) => !s.implemented);

  return (
    <>
      <Helmet><title>{webAppConfig.NAME_FOR_BROWSER_TAB_TITLE}</title></Helmet>
      <PageHeader
        title="National – US States"
        actions={(
          <RefreshButton>
            <Tooltip title="Refresh">
              <IconButton onClick={() => queryClient.invalidateQueries()}>
                <Sync sx={{ fontSize: 30 }} />
              </IconButton>
            </Tooltip>
          </RefreshButton>
        )}
      />

      <StateFilter
        $hasSearch={Boolean(search)}
        placeholder="Filtering by State"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
      />

      <TitleStack>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" size="large" onClick={() => setShowStartRunModal(true)}>Start a run</Button>
        </Stack>
      </TitleStack>

      {active.length > 0 && (
        <RunAlert severity="info" icon={false}>
          {active.map((j) => (
            <RunAlertRow>
              <Box key={j.jobId}>
                <StatusText status={j.status} />
                <To to={`/states/${j.stateCode}`}><b>{j.stateCode}</b></To> {kindLabel[j.kind].toLowerCase()}
                {j.normalizeCaptureId && ` retrieve ${j.normalizeCaptureId}`}
                {j.status === 'running' && <Typography component="span" color="text.secondary">, {duration(j.startedAt, null)} so far</Typography>}
              </Box>
            </RunAlertRow>
          ))}
        </RunAlert>
      )}

      {!states.data ? <Pending query={states} /> : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>State</TableCell>
                <TableCell>Overview URLs</TableCell>
                <TableCell>Roster URLs</TableCell>
                <TableCell>Latest Retrieve</TableCell>
                <TableCell>Elections</TableCell>
                <TableCell>Recent Executions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {implemented.map((s) => <StateRow key={s.code} state={s} onStart={() => setShowStartRunModal(true, { stateCode: s.code })} />)}
            </TableBody>
          </Table>
          {shown.length === 0 && <NoMatchesTypography>No state matches “{search}”.</NoMatchesTypography>}
          {unimplemented.length > 0 && (
            <StatesAccordion variant="outlined" disableGutters>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="h3">{unimplemented.length} {unimplemented.length === 1 ? 'state' : 'states'} with no collector yet</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <StatesTypography>{unimplemented.map((s) => s.name).join(', ')}</StatesTypography>
              </AccordionDetails>
            </StatesAccordion>
          )}
        </Box>
      )}
    </>
  );
}


const RefreshButton = styled('div')`
  border: 1;
  borderColor: 'divider';
  borderRadius: 1;
  width: 52;
  height: 52;
`;

const StateFilter = styled(TextField) <{ $hasSearch: boolean }>`
  width: 640px;
  max-width: 100%;
  margin-bottom: 20px;

  & .MuiInputBase-input {
    font-style: ${({ $hasSearch }) => ($hasSearch ? 'normal' : 'italic')};
  }
`;

const TitleStack = styled('div')`
  margin-bottom: 16px;
`;

const RunAlert = styled(Alert)`
  margin-bottom: 16px;
`;

const RunAlertRow = styled('div')`
  display: 'flex';
  gap: 1;
  alignItems: 'center';
`;

const StatesAccordion = styled(Accordion)`
  margin-top: 32px;
  
  &::before {
    display: none;
  }
`;

const NoMatchesTypography = styled('Typography').attrs({
  color: 'text.secondary',
})`
  padding: 16px 0;
`;

const StatesTypography = styled('Typography').attrs({
  color: 'text.secondary',
})`
  lineHeight: 1.9;
`;
