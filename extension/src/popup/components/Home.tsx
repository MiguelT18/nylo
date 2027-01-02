import { getPlanLimits, type Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import type { Translate } from '../../i18n/index.ts';
import { loadAccount, type Account } from '@nylo/session';
import { loadWatched, type WatchedHere } from '../../lib/monitors.ts';
import { readPage, type Page } from '../../lib/page.ts';
import { ErrorMessage } from './ErrorMessage.tsx';
import { Icon } from './Icon.tsx';
import { PickHere } from './PickHere.tsx';
import { HomeSkeleton } from './Skeleton.tsx';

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

  if (!loaded && !failed) return <HomeSkeleton t={t} />;
  return (
    <div className="home">
      {loaded ? (
        <PickHere t={t} language={language} {...loaded} />
      ) : (
        <section className="notice">
          <ErrorMessage text={t('common.error')} />
          <button className="button" type="button" onClick={load}>
            {t('common.retry')}
          </button>
        </section>
      )}
      <footer className={loaded ? 'account' : undefined}>
        {loaded && <Usage t={t} account={loaded.account} />}
        <div className="who">
          {loaded && <span title={loaded.account.email}>{loaded.account.email}</span>}
          <button
            className="link"
            type="button"
            onClick={() => {
              setSignOutFailed(false);
              onSignOut().catch(() => setSignOutFailed(true));
            }}
          >
            <Icon name="leave" />
            {t('auth.signOut')}
          </button>
        </div>
        {signOutFailed && <ErrorMessage text={t('common.error')} />}
      </footer>
    </div>
  );
}

const PLAN_ICONS = { FREE: 'sprout', PRO: 'bolt', AGENCY: 'layers' } as const;

/** El plan, con su color, y cuánto queda de él. */
function Usage({ t, account: { plan, activeMonitors } }: { t: Translate; account: Account }) {
  const max = getPlanLimits(plan).maxActiveMonitors;
  return (
    <div className={`usage plan-${plan}`}>
      <p className="plan">
        <Icon name={PLAN_ICONS[plan]} />
        {t('home.plan', { plan: t(`plans.name.${plan}`) })}
      </p>
      <p>{t('home.usage', { count: activeMonitors, max })}</p>
      <div className="meter" aria-hidden="true">
        <i style={{ width: `${Math.min(100, (100 * activeMonitors) / max)}%` }} />
      </div>
    </div>
  );
}
