import '@idds/react/index.css';
import './index.css';
import { setBrandTheme } from '@idds/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

setBrandTheme('default');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
