import type { Locale } from '@nylo/shared';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { saveLanguage, translator, type Translate } from '../i18n/index.ts';
import { saveAccountLanguage } from '@nylo/session';
import { forgetPendingLink, restoreSession, type PendingLink, type Restored } from '../lib/auth.ts';
import { rememberSession } from '../lib/first-paint.ts';
import { SESSION_KEY } from '../lib/supabase.ts';
import { CheckEmail } from './components/CheckEmail.tsx';
import { ErrorMessage } from './components/ErrorMessage.tsx';
import { Frame } from './components/Frame.tsx';
import { Home } from './components/Home.tsx';
import { SignIn } from './components/SignIn.tsx';
import { HomeSkeleton } from './components/Skeleton.tsx';

/** Lo que se lee antes de pintar. La sesión puede tardar y se pide después. */
export interface Start {
  language: Locale;
  pending: PendingLink | null;
  /** Hay una sesión guardada que comprobar. Sin ella no se espera nada: sale el formulario. */
  returning: boolean;
}

export function App({ client, start }: { client: SupabaseClient | null; start: Start }) {
  const [language, setLanguage] = useState(start.language);
  const [session, setSession] = useState<Session | null>(null);
  const t = translator(language);

  const showLanguage = useCallback((next: Locale) => {
    setLanguage(next);
    void saveLanguage(next);
  }, []);

  const chooseLanguage = (next: Locale) => {
    showLanguage(next);
    // Sin conexión, queda guardado aquí y la cuenta conserva el anterior.
    if (client && session) saveAccountLanguage(client, session.user.id, next).catch(() => undefined);
  };

  return (
    <Frame t={t} language={language} onLanguage={chooseLanguage}>
      {client ? (
        <Access
          t={t}
          language={language}
          client={client}
          session={session}
          firstPending={start.pending}
          returning={start.returning}
          onSession={setSession}
          onLanguage={showLanguage}
        />
      ) : (
        <section className="notice">
          <ErrorMessage text={t('auth.unavailable')} />
        </section>
      )}
    </Frame>
  );
}

interface AccessProps {
  t: Translate;
  language: Locale;
  client: SupabaseClient;
  session: Session | null;
  firstPending: PendingLink | null;
  returning: boolean;
  onSession: (session: Session | null) => void;
  onLanguage: (language: Locale) => void;
}

function Access({ t, language, client, session, firstPending, returning, onSession, onLanguage }: AccessProps) {
  const [pending, setPending] = useState(firstPending);
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState<Restored['problem'] | 'loading'>(returning ? 'loading' : null);
  const leaving = useRef(false);

  // También avisa si el enlace se abre en otra pestaña con el popup abierto.
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION') return;
      if (event === 'SIGNED_OUT') setProblem(leaving.current ? null : 'expired');
      if (event === 'SIGNED_IN') setPending(null);
      onSession(next);
      rememberSession(next !== null);
    });
    return () => data.subscription.unsubscribe();
  }, [client, onSession]);

  useEffect(() => {
    void restoreSession(client, SESSION_KEY).then((restored) => {
      onSession(restored.session);
      rememberSession(restored.session !== null);
      setProblem(restored.problem);
    });
  }, [client, onSession]);

  const signOut = async () => {
    leaving.current = true;
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } finally {
      leaving.current = false;
    }
  };

  if (session) return <Home t={t} language={language} client={client} onLanguage={onLanguage} onSignOut={signOut} />;
  if (problem === 'loading') return <HomeSkeleton t={t} />;
  if (problem === 'offline') {
    return (
      <section className="notice">
        <ErrorMessage text={t('auth.offline')} />
        <button className="button" type="button" onClick={() => location.reload()}>
          {t('common.retry')}
        </button>
      </section>
    );
  }
  if (pending) {
    return (
      <CheckEmail
        t={t}
        language={language}
        client={client}
        pending={pending}
        onSent={setPending}
        onChangeEmail={() => {
          setEmail(pending.email);
          setPending(null);
          void forgetPendingLink();
        }}
      />
    );
  }
  return (
    <SignIn
      t={t}
      language={language}
      client={client}
      expired={problem === 'expired'}
      initialEmail={email}
      onSent={setPending}
    />
  );
}
