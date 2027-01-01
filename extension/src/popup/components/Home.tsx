import { getPlanLimits, type Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import type { Translate } from '../../i18n/index.ts';
import { loadAccount, type Account } from '@nylo/session';
import { ErrorMessage } from './ErrorMessage.tsx';
import { SlotsSkeleton, WhoSkeleton } from './Skeleton.tsx';

const SHOWN_TAGS = 3;

interface Props {
  t: Translate;
  client: SupabaseClient;
  onLanguage: (language: Locale) => void;
  onSignOut: () => Promise<void>;
}

export function Home({ t, client, onLanguage, onSignOut }: Props) {
  const [account, setAccount] = useState<Account | null>(null);
  const [failed, setFailed] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const load = useCallback(
    () =>
      loadAccount(client).then(
        (loaded) => {
          setFailed(false);
          setAccount(loaded);
          onLanguage(loaded.language);
        },
        () => setFailed(true),
      ),
    [client, onLanguage],
  );

  useEffect(() => void load(), [load]);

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
      {account && <Slots t={t} account={account} />}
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
function Slots({ t, account }: { t: Translate; account: Account }) {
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
      {account.activeMonitors === 0 && (
        <>
          <h1>{t('home.empty')}</h1>
          <p>{t('home.soon')}</p>
        </>
      )}
    </section>
  );
}
