import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { connect } from './lib/live.ts';
import { queries } from './lib/api.ts';
import './theme.css';

// the website's <html data-phase>, here from the system's light or dark
const light = window.matchMedia('(prefers-color-scheme: light)');
const phase = () => document.documentElement.setAttribute('data-phase', light.matches ? 'day' : 'night');
phase();
light.addEventListener('change', phase);

connect();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
