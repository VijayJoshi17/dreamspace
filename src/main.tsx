import '@fontsource-variable/instrument-sans';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startAccount } from './store/account';
import { start } from './store/projects';

void start().then(startAccount);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
