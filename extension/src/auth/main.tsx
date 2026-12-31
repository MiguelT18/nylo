import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readLanguage, saveLanguage, translator } from '../i18n/index.ts';
import { finishSignIn } from '../lib/auth.ts';
import { supabase } from '../lib/supabase.ts';
import { Frame } from '../popup/components/Frame.tsx';
import '../popup/styles.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

const firstLanguage = await readLanguage();
const signedIn = supabase ? await finishSignIn(supabase, new URL(location.href)).catch(() => false) : false;
// El código ya no sirve: fuera de la barra y del historial.
history.replaceState(null, '', location.pathname);

function LinkResult() {
  const [language, setLanguage] = useState(firstLanguage);
  const t = translator(language);
  return (
    <Frame
      t={t}
      language={language}
      onLanguage={(next) => {
        setLanguage(next);
        void saveLanguage(next);
      }}
    >
      <section className={signedIn ? 'tag tag-coral' : 'tag tag-paper'} aria-live="polite">
        <h1>{t(signedIn ? 'auth.welcome' : 'auth.linkInvalid')}</h1>
        <p>{t(signedIn ? 'auth.welcomeHelp' : 'auth.linkInvalidHelp')}</p>
        <button className="button" type="button" onClick={() => window.close()}>
          {t('auth.closeTab')}
        </button>
      </section>
    </Frame>
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <LinkResult />
  </StrictMode>,
);
