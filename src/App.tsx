import { Box } from '@mui/material';
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import LoadingWheel from './js/common/components/Widgets/LoadingWheel';
import { renderLog } from './js/common/utils/logging';
import AppModals from './js/components/Navigation/AppModals';
import Header from './js/components/Navigation/Header';
import Pending from './js/components/Widgets/Pending';
import SignIn from './js/pages/SignIn';
import { useMe } from './js/react-query/RosterQuery';

// Each page loads when it is first visited, as in weconnect-client.
const Activity = lazy(() => import('./js/pages/Activity'));
const CapturePage = lazy(() => import('./js/pages/CapturePage'));
const ElectionPage = lazy(() => import('./js/pages/ElectionPage'));
const MappingPage = lazy(() => import('./js/pages/MappingPage'));
const Overview = lazy(() => import('./js/pages/Overview'));
const RunPage = lazy(() => import('./js/pages/RunPage'));
const StatePage = lazy(() => import('./js/pages/StatePage'));

function App () {
  renderLog('App');
  const me = useMe();

  if (me.data === undefined) return <Box sx={{ p: 4 }}><Pending query={me} /></Box>;
  if (me.data === null) return <SignIn />;

  return (
    <>
      <Header userName={me.data.userName} />
      <Box component="main" sx={{ maxWidth: 1480, mx: 'auto', px: { xs: 2, md: 4 }, py: 4, bgcolor: 'background.paper', minHeight: 'calc(100vh - 72px)' }}>
        <Suspense fallback={LoadingWheel}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/retrieves/:id" element={<CapturePage />} />
            <Route path="/retrieves/:id/mapping" element={<MappingPage />} />
            <Route path="/runs/:id" element={<RunPage />} />
            <Route path="/states/:code" element={<StatePage />} />
            <Route path="/states/:code/elections/:key" element={<ElectionPage />} />
          </Routes>
        </Suspense>
      </Box>
      <AppModals />
    </>
  );
}

export default App;
