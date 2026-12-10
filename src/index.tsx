import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import { CssBaseline, StyledEngineProvider, ThemeProvider } from '@mui/material';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter } from 'react-router';
import App from './App';
import ErrorBoundary from './js/common/components/Widgets/ErrorBoundary';
import consoleTheme from './js/components/Style/consoleTheme';
import queryClient from './js/react-query/queryClient';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <StyledEngineProvider injectFirst>
          <ThemeProvider theme={consoleTheme}>
            <CssBaseline />
            <QueryClientProvider client={queryClient}>
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </QueryClientProvider>
          </ThemeProvider>
        </StyledEngineProvider>
      </HelmetProvider>
    </ErrorBoundary>
  </StrictMode>,
);
