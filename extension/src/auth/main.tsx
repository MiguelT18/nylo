import type { Finished } from '@nylo/session';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Key, readLanguage, saveLanguage, translator } from '../i18n/index.ts';
import { finishSignIn } from '../lib/auth.ts';
import { supabase } from '../lib/supabase.ts';
import { Frame } from '../popup/components/Frame.tsx';
import { Icon } from '../popup/components/Icon.tsx';
import { Tag } from '../popup/components/Tag.tsx';
import '../popup/styles.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

const firstLanguage = await readLanguage();
const result: Finished = supabase
  ? await finishSignIn(supabase, new URL(location.href)).catch((): Finished => 'badLink')
  : 'badLink';

const TEXTS: Record<Finished, [Key, Key]> = {
  entered: ['auth.welcome', 'auth.welcomeHelp'],
  badLink: ['auth.linkInvalid', 'auth.linkInvalidHelp'],
  googleFailed: ['auth.googleFailed', 'auth.googleFailedOpen'],
};
// El código ya no sirve: fuera de la barra y del historial.
history.replaceState(null, '', location.pathname);

function LinkResult() {
  const [language, setLanguage] = useState(firstLanguage);
  const t = translator(language);
  const [title, help] = TEXTS[result];
  return (
    <Frame
      t={t}
      language={language}
      onLanguage={(next) => {
        setLanguage(next);
        void saveLanguage(next);
      }}
    >
      <div className="intro" aria-live="polite">
        <h1>{t(title)}</h1>
        <p>{t(help)}</p>
      </div>
      <Tag side={result === 'entered' ? 'front' : 'back'}>
        <span className="stamp">
          <Icon name={result === 'entered' ? 'ok' : 'error'} />
        </span>
        <button className="button button-ink" type="button" onClick={() => window.close()}>
          {t('auth.closeTab')}
        </button>
      </Tag>
    </Frame>
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <LinkResult />
  </StrictMode>,
);
