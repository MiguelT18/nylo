import { getPlanLimits, type Locale, timeAgo } from '@nylo/shared';
import type { Account } from '@nylo/session';
import { useState } from 'react';
import type { Key, Translate } from '../../i18n/index.ts';
import { describe } from '../../lib/format.ts';
import type { WatchedHere } from '../../lib/monitors.ts';
import { startPicking, type Page } from '../../lib/page.ts';
import { ErrorMessage } from './ErrorMessage.tsx';
import { Icon } from './Icon.tsx';
import { HangingTag } from './Tag.tsx';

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
  const [now] = useState(() => Date.now());

  const pick = async (tabId: number, monitorId: string | null) => {
    setProblem(null);
    const result = await startPicking(tabId, { language, plan: account.plan, monitorId });
    if (result === 'picking') window.close();
    else setProblem(result === 'shopify' ? 'home.shopify' : 'home.blocked');
  };

  const [first] = watched;
  const isFull = account.activeMonitors >= getPlanLimits(account.plan).maxActiveMonitors;
  const [title, help]: [Key, Key | null] = !page
    ? ['home.noPage', 'home.noPageHelp']
    : first
      ? ['home.watched', null]
      : ['home.pick', isFull ? null : 'home.pickHelp'];

  return (
    <>
      <div className="here">
        <div className="intro">
          <h1>{t(title)}</h1>
          {help && <p>{t(help)}</p>}
        </div>
        <HangingTag value={first ? describe(t, language, first.reading) : ''} hot={page !== null} />
      </div>
      {page && first && (
        <ul className="ticket">
          {watched.map((monitor) => (
            <li key={monitor.id}>
              <strong title={monitor.title}>{monitor.title}</strong>
              <span className="value">{describe(t, language, monitor.reading)}</span>
              <Status t={t} language={language} monitor={monitor} now={now} />
              <button className="link" type="button" onClick={() => pick(page.tabId, monitor.id)}>
                {t('home.reselect')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {page && isFull && !first && <ErrorMessage text={t('plans.limitReached')} />}
      {page && !isFull && (
        <button className={first ? 'button button-quiet' : 'button'} type="button" onClick={() => pick(page.tabId, null)}>
          <Icon name="target" />
          {t(first ? 'home.pickAnother' : 'home.pickButton')}
        </button>
      )}
      {problem && <ErrorMessage text={t(problem)} />}
    </>
  );
}

const ICONS = { ACTIVE: 'ok', PAUSED: 'paused', ERROR: 'error' } as const;
const SINCE = { ACTIVE: 'status.activeSince', PAUSED: 'status.pausedSince', ERROR: 'status.errorSince' } as const;
const PENDING = { ACTIVE: 'status.activePending', PAUSED: 'status.pausedPending', ERROR: 'status.errorPending' } as const;

interface StatusProps {
  t: Translate;
  language: Locale;
  monitor: WatchedHere;
  now: number;
}

/** El estado y la última revisión con éxito, con icono y texto, como en el panel. */
function Status({ t, language, monitor: { status, lastCheckedAt }, now }: StatusProps) {
  return (
    <span className={`status status-${status}`}>
      <Icon name={status === 'ACTIVE' && !lastCheckedAt ? 'pending' : ICONS[status]} />
      <span>{lastCheckedAt ? t(SINCE[status], { when: timeAgo(lastCheckedAt, now, language) }) : t(PENDING[status])}</span>
    </span>
  );
}
