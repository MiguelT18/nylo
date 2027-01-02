import { getPlanLimits, type Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Translate } from '../../i18n/index.ts';
import { loadAccount, type Account } from '@nylo/session';
import { loadWatched, type WatchedHere } from '../../lib/monitors.ts';
import { readPage, type Page } from '../../lib/page.ts';
import { ErrorMessage } from './ErrorMessage.tsx';
import { PickHere } from './PickHere.tsx';
import { SlotsSkeleton, WhoSkeleton } from './Skeleton.tsx';

const SHOWN_TAGS = 3;

interface Props {
  t: Translate;
  language: Locale;
  client: SupabaseClient;
  onLanguage: (language: Locale) => void;
  onSignOut: () => Promise<void>;
}

/** La cuenta y la página que hay delante: la pantalla sale entera o no sale. */
interface Loaded {
  account: Account;
  page: Page | null;
  watched: WatchedHere[];
}

async function loadAll(client: SupabaseClient): Promise<Loaded> {
  const page = await readPage();
  const [account, watched] = await Promise.all([loadAccount(client), page ? loadWatched(client, page.url) : []]);
  return { account, page, watched };
}

export function Home({ t, language, client, onLanguage, onSignOut }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const load = useCallback(
    () =>
      loadAll(client).then(
        (next) => {
          setFailed(false);
          setLoaded(next);
          onLanguage(next.account.language);
        },
        () => setFailed(true),
      ),
    [client, onLanguage],
  );

  useEffect(() => void load(), [load]);
  const account = loaded?.account;

  return (
    <>
      {failed && (
        <section className="notice">
          <ErrorMessage text={t('common.error')} />
          <button className="button" type="button" onClick={load}>
            {t('common.retry')}
          </button>
        </section>
      )}
      {!account && !failed && <SlotsSkeleton t={t} />}
      {loaded && (
        <Slots t={t} account={loaded.account}>
          <PickHere t={t} language={language} {...loaded} />
        </Slots>
      )}
      <footer className="account">
        <div className="who">
          {!account && !failed && <WhoSkeleton />}
          {account && (
            <>
              <strong title={account.email}>{account.email}</strong>
              <span>{t('home.plan', { plan: t(`plans.name.${account.plan}`) })}</span>
            </>
          )}
        </div>
        <button
          className="link"
          type="button"
          onClick={() => {
            setSignOutFailed(false);
            onSignOut().catch(() => setSignOutFailed(true));
          }}
        >
          {t('auth.signOut')}
        </button>
        {signOutFailed && <ErrorMessage text={t('common.error')} />}
      </footer>
    </>
  );
}

/** Cada producto vigilado es una etiqueta colgada; las libres están sin escribir. */
function Slots({ t, account, children }: { t: Translate; account: Account; children: ReactNode }) {
  const max = getPlanLimits(account.plan).maxActiveMonitors;
  const usage = t('home.usage', { count: account.activeMonitors, max });
  return (
    <section className="slots">
      <ul className="rail" aria-hidden="true">
        {Array.from({ length: SHOWN_TAGS }, (_, index) => (
          <li key={index} className={index < account.activeMonitors ? 'slot slot-used' : 'slot'} />
        ))}
      </ul>
      <p className="usage">{usage}</p>
      {children}
    </section>
  );
}
