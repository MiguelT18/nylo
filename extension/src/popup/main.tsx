import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readLanguage } from '../i18n/index.ts';
import { readPendingLink } from '../lib/auth.ts';
import { storage } from '../lib/storage.ts';
import { SESSION_KEY, supabase } from '../lib/supabase.ts';
import { App } from './App.tsx';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

const [language, pending, stored] = await Promise.all([
  readLanguage(),
  readPendingLink(),
  storage.getItem(SESSION_KEY),
]);

createRoot(rootElement).render(
  <StrictMode>
    <App client={supabase} start={{ language, pending, returning: stored !== null }} />
  </StrictMode>,
);
