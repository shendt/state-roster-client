import { Box, Button, Link, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { type ReactNode } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate, useParams } from 'react-router';
import { renderLog } from '../common/utils/logging';
import numberWithCommas from '../common/utils/numberWithCommas';
import CaptureElections from '../components/Elections/CaptureElections';
import { setShowStartRunModal } from '../components/Navigation/AppModals';
import { mono } from '../components/Style/textStyles';
import Empty from '../components/Widgets/Empty';
import ErrorText from '../components/Widgets/ErrorText';
import Facts from '../components/Widgets/Facts';
import Log from '../components/Widgets/Log';
import PageHeader from '../components/Widgets/PageHeader';
import Pending from '../components/Widgets/Pending';
import StatusText from '../components/Widgets/StatusText';
import To from '../components/Widgets/To';
import webAppConfig from '../config';
import type { Capture, CaptureDetail } from '../react-query/apiTypes';
import { payloadUrl, useApi } from '../react-query/RosterQuery';
import { runType } from '../utils/runUtils';
import { bytes, duration, minuteOf } from '../utils/timeAndSizeFormat';

function payloads (c: Capture): string {
  if (c.filesPresent) return `on disk at data/${c.rawDir}`;
  return c.status === 'running' ? 'being written' : 'not on disk, so this retrieve cannot be normalized';
}

// Why a fetch has no saved data to view, or null when it does.
function savedData (filesPresent: boolean, hasPayload: boolean): ReactNode {
  if (!hasPayload) return <Typography component="span" color="text.secondary" sx={{ fontSize: 'inherit' }}>none</Typography>;
  if (!filesPresent) return <Typography component="span" color="text.secondary" sx={{ fontSize: 'inherit' }}>pruned</Typography>;
  return null;
}

export default function CapturePage () {
  renderLog('CapturePage');
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useApi<CaptureDetail>(`/captures/${id}`, (data) => (data?.capture.status === 'running' ? 2000 : false));
  if (!detail.data) return <Pending query={detail} />;

  const { capture: c, fetches, passes, runs } = detail.data;
  const canNormalize = c.status === 'succeeded' && c.filesPresent;

  return (
    <>
      <Helmet><title>{`Retrieve ${c.captureId} - ${webAppConfig.NAME_FOR_BROWSER_TAB_TITLE}`}</title></Helmet>
      <PageHeader
        crumbs={[['National – US States', '/'], [c.stateCode, `/states/${c.stateCode}`]]}
        title={<>Retrieve {c.captureId} <StatusText status={c.status} /></>}
        actions={canNormalize && (
          <>
            <Button variant="outlined" size="large" onClick={() => navigate(`/retrieves/${c.captureId}/mapping`)}>Map columns</Button>
            <Button variant="contained" size="large" onClick={() => setShowStartRunModal(true, { stateCode: c.stateCode, normalizeCaptureId: c.captureId })}>Normalize this retrieve</Button>
          </>
        )}
      />

      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Facts items={[
          ['State and Year', `${c.stateCode} ${c.year}${c.wayback ? `, via Wayback ${c.wayback}` : ''}`],
          ['Run Type', runType(c.source)],
          ['Start Date', minuteOf(c.startedAt)],
          ['End Date', c.finishedAt ? minuteOf(c.finishedAt) : 'running'],
          ['Duration', duration(c.startedAt, c.finishedAt)],
          ['Fetched', `${c.fetchCount} requests, ${bytes(c.rawBytes)}`],
          ['Requested By', c.requestedBy],
          ['Payloads', payloads(c)],
        ]}
        />
        <ErrorText text={c.errorText} />
      </Paper>

      <CaptureElections capture={c} />

      <Typography variant="h2">Normalizations of this retrieve</Typography>
      {passes.length === 0 ? <Empty>None yet.</Empty> : (
        <Table size="small">
          <TableHead><TableRow><TableCell>Pass</TableCell><TableCell>Run Type</TableCell><TableCell>Status</TableCell><TableCell>Date Created</TableCell><TableCell>Runs</TableCell><TableCell align="right">Gaps</TableCell></TableRow></TableHead>
          <TableBody>
            {passes.map((p) => (
              <TableRow key={p.passId}>
                <TableCell>Pass {p.passId}</TableCell>
                <TableCell>{runType(p.source)}</TableCell>
                <TableCell><StatusText status={p.status} /></TableCell>
                <TableCell>{minuteOf(p.requestedAt)}</TableCell>
                <TableCell>
                  {runs.filter((r) => r.passId === p.passId).map((r) => (
                    <Box key={r.runId}><To to={`/runs/${r.runId}`}>Run {r.runId} – {r.electionDate} {r.electionType}</To> <Typography component="span" color="text.secondary" sx={{ fontSize: '0.8rem' }}>{numberWithCommas(r.candidateCount)} candidates</Typography></Box>
                  ))}
                  <ErrorText text={p.errorText} />
                </TableCell>
                <TableCell align="right">{p.gaps.length}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Typography variant="h2">Fetches</Typography>
      {fetches.length === 0 ? <Empty>{c.status === 'running' ? 'Fetch records are stored when the retrieve finishes.' : 'No fetches recorded.'}</Empty> : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow><TableCell align="right">#</TableCell><TableCell>Role</TableCell><TableCell>Keys</TableCell><TableCell>Request</TableCell><TableCell align="right">HTTP</TableCell><TableCell align="right">Size</TableCell><TableCell align="right">Time</TableCell><TableCell>Saved data</TableCell></TableRow></TableHead>
            <TableBody>
              {fetches.map((f) => (
                <TableRow key={f.seq} hover>
                  <TableCell align="right">{f.seq}</TableCell>
                  <TableCell>{f.role}</TableCell>
                  <TableCell sx={mono}>{f.keys && Object.entries(f.keys).map(([k, v]) => `${k}=${v}`).join(' ')}</TableCell>
                  <TableCell sx={{ ...mono, overflowWrap: 'anywhere' }}>{f.method} {f.url}{f.error && <Typography color="error" sx={{ fontSize: 'inherit' }}>{f.error}</Typography>}</TableCell>
                  <TableCell align="right" sx={{ color: f.status !== null && f.status < 400 ? undefined : 'error.main' }}>{f.status ?? 'none'}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{bytes(f.bytes)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{f.durationMs} ms</TableCell>
                  <TableCell>
                    {savedData(c.filesPresent, f.hasPayload) ?? <Link href={payloadUrl(c.captureId, f.seq)} target="_blank" rel="noreferrer">View</Link>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      <Typography variant="h2">Log</Typography>
      <Log text={c.logText ?? 'No log yet.'} />
    </>
  );
}
