import '@idds/react/index.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Router } from './shell/router';
import { SessionProvider } from './shell/session';
import { startTheme } from './shell/theme';

startTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <Router />
    </SessionProvider>
  </StrictMode>,
);
