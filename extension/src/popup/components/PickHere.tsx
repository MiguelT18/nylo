import { getPlanLimits, type Locale } from '@nylo/shared';
import type { Account } from '@nylo/session';
import { useState } from 'react';
import type { Key, Translate } from '../../i18n/index.ts';
import type { WatchedHere } from '../../lib/monitors.ts';
import { startPicking, type Page } from '../../lib/page.ts';
import { ErrorMessage } from './ErrorMessage.tsx';

interface Props {
  t: Translate;
  language: Locale;
  account: Account;
  page: Page | null;
  watched: WatchedHere[];
}

/** Qué se puede hacer con la página abierta: empezar a vigilar o volver a elegir. */
export function PickHere({ t, language, account, page, watched }: Props) {
  const [problem, setProblem] = useState<Key | null>(null);

  if (!page) {
    return (
      <>
        <h1>{t('home.noPage')}</h1>
        <p>{t('home.noPageHelp')}</p>
      </>
    );
  }

  const pick = async (monitorId: string | null) => {
    setProblem(null);
    const result = await startPicking(page.tabId, { language, plan: account.plan, monitorId });
    if (result === 'picking') window.close();
    else setProblem(result === 'shopify' ? 'home.shopify' : 'home.blocked');
  };

  const isFull = account.activeMonitors >= getPlanLimits(account.plan).maxActiveMonitors;
  return (
    <>
      <h1>{t(watched.length > 0 ? 'home.watched' : 'home.pick')}</h1>
      {watched.length > 0 ? (
        <ul className="watched">
          {watched.map(({ id, title }) => (
            <li key={id}>
              <span>{title}</span>
              <button className="link" type="button" onClick={() => pick(id)}>
                {t('home.reselect')}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        !isFull && <p>{t('home.pickHelp')}</p>
      )}
      {isFull ? (
        watched.length === 0 && <ErrorMessage text={t('plans.limitReached')} />
      ) : (
        <button className="button button-coral" type="button" onClick={() => pick(null)}>
          {t(watched.length > 0 ? 'home.pickAnother' : 'home.pickButton')}
        </button>
      )}
      {problem && <ErrorMessage text={t(problem)} />}
    </>
  );
}
