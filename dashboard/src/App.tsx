import { saveAccountLanguage } from '@nylo/session';
import type { Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AccountMenu } from './components/AccountMenu.tsx';
import { Frame } from './components/Frame.tsx';
import { LanguageSwitch } from './components/LanguageSwitch.tsx';
import { Notice } from './components/Notice.tsx';
import { AccountSkeleton, DetailSkeleton, ListSkeleton, ProductsSkeleton } from './components/Skeleton.tsx';
import { type Key, readLanguage, saveLanguage, translator } from './i18n/index.ts';
import { forgetPendingLink, leftOnPurpose, noteSignOut, readPendingLink, rememberPage, sendMagicLink, startGoogle } from './lib/auth.ts';
import { parseRoute } from './lib/route.ts';
import { type Entry, startOnce } from './lib/start.ts';
import { SESSION_KEY } from './lib/storage.ts';
import { hasGoogle, supabase } from './lib/supabase.ts';
import { Access } from './pages/Access.tsx';
import { Panel } from './pages/Panel.tsx';
import { Settings } from './pages/Settings.tsx';

// En desarrollo y sin base, el panel se ve con productos de ejemplo. La
// condición es fija al compilar: en producción este código no existe.
const Example = import.meta.env.DEV ? lazy(() => import('./dev/Example.tsx')) : null;

export function App() {
  const [language, setLanguage] = useState(readLanguage);
  const showLanguage = useCallback((next: Locale) => {
    setLanguage(next);
    saveLanguage(next);
  }, []);
  const t = translator(language);

  if (supabase) return <Entrance client={supabase} language={language} onLanguage={showLanguage} />;
  if (Example) {
    return (
      <Suspense>
        <Example />
      </Suspense>
    );
  }
  return (
    <Frame t={t} language={language}>
      <Notice text={t('auth.unavailable')} />
    </Frame>
  );
}

interface Props {
  client: SupabaseClient;
  language: Locale;
  onLanguage: (language: Locale) => void;
}

function Entrance({ client, language, onLanguage }: Props) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const t = translator(language);

  useEffect(() => {
    let stop = () => {};
    let alive = true;
    void startOnce(client).then((first) => {
      if (!alive) return;
      setEntry(first);
      // También avisa si se entra o se sale en otra pestaña.
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (session) {
          setEntry({ session, problem: null, pending: null });
          if (event === 'SIGNED_IN') void forgetPendingLink();
        } else if (event === 'SIGNED_OUT') {
          void leftOnPurpose().then((left) =>
            setEntry({ session: null, problem: left ? null : 'expired', pending: null }),
          );
        }
      });
      stop = () => data.subscription.unsubscribe();
    });
    return () => {
      alive = false;
      stop();
    };
  }, [client]);

  const leave = useCallback(async () => {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }, [client]);
  // El servidor ya no acepta la sesión: al borrarla se pide entrar otra vez.
  const expire = useCallback(() => void leave().catch(() => undefined), [leave]);

  if (entry?.session) {
    const { user } = entry.session;
    const chooseLanguage = (next: Locale) => {
      onLanguage(next);
      // Sin conexión, queda guardado aquí y la cuenta conserva el anterior.
      saveAccountLanguage(client, user.id, next).catch(() => undefined);
    };
    const signOut = async () => {
      await noteSignOut();
      await leave();
    };
    return (
      <Panel
        key={user.id}
        client={client}
        language={language}
        onLanguage={onLanguage}
        onExpired={expire}
        renderCorner={(plan) => <AccountMenu t={t} language={language} plan={plan} onLanguage={chooseLanguage} onSignOut={signOut} />}
        renderSettings={(account) => (
          <Settings t={t} language={language} account={account} onLanguage={chooseLanguage} onSignOut={signOut} />
        )}
      />
    );
  }

  if (!entry) {
    const { page } = parseRoute(location.pathname);
    // Sin sesión guardada, la entrada sale enseguida: no hay lista que anunciar.
    const returning = page === 'callback' || localStorage.getItem(SESSION_KEY) !== null;
    return (
      <Frame t={t} language={language}>
        {returning && (
          <>
            <output className="visually-hidden">{t('common.loading')}</output>
            {page === 'account' ? <AccountSkeleton /> : page === 'monitor' ? <DetailSkeleton /> : page === 'products' ? <ProductsSkeleton /> : <ListSkeleton />}
          </>
        )}
      </Frame>
    );
  }

  const send = async (email: string): Promise<Key | null> => {
    const failure = await sendMagicLink(client, email, language).catch((): Key => 'common.error');
    if (failure) return failure;
    await rememberPage(location.pathname);
    setEntry({ session: null, problem: entry.problem, pending: await readPendingLink() });
    return null;
  };

  const enterWithGoogle = async (): Promise<Key | null> => {
    const url = await startGoogle(client, language).catch(() => null);
    if (!url) return 'auth.googleFailed';
    await rememberPage(location.pathname);
    location.assign(url);
    return null;
  };

  return (
    <Frame t={t} language={language} corner={<LanguageSwitch t={t} language={language} onChange={onLanguage} />}>
      {entry.problem === 'offline' ? (
        <Notice text={t('auth.offline')}>
          <button className="button" type="button" onClick={() => location.reload()}>
            {t('common.retry')}
          </button>
        </Notice>
      ) : (
        <Access
          key={entry.problem}
          t={t}
          reason={entry.problem}
          pending={entry.pending}
          email={entry.email ?? ''}
          send={send}
          enterWithGoogle={hasGoogle ? enterWithGoogle : null}
          onChangeEmail={() => {
            void forgetPendingLink();
            setEntry({ ...entry, pending: null });
          }}
        />
      )}
    </Frame>
  );
}
