import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readLanguage } from '../i18n/index.ts';
import { readPendingLink } from '../lib/auth.ts';
import { supabase } from '../lib/supabase.ts';
import { App } from './App.tsx';
import './styles.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

const [language, pending] = await Promise.all([readLanguage(), readPendingLink()]);

createRoot(rootElement).render(
  <StrictMode>
    <App client={supabase} start={{ language, pending }} />
  </StrictMode>,
);
