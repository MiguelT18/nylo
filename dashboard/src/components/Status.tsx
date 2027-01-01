import type { Locale } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import { timeAgo, timeUntil } from '../lib/format.ts';
import type { Monitor } from '../lib/monitors.ts';
import { Icon } from './Icon.tsx';

interface Props {
  t: Translate;
  language: Locale;
  monitor: Monitor;
  now: number;
}

const ICONS = { ACTIVE: 'ok', PAUSED: 'paused', ERROR: 'error' } as const;
const SINCE = { ACTIVE: 'status.activeSince', PAUSED: 'status.pausedSince', ERROR: 'status.errorSince' } as const;
const PENDING = { ACTIVE: 'status.activePending', PAUSED: 'status.pausedPending', ERROR: 'status.errorPending' } as const;

/** El estado y la última revisión con éxito, con icono y texto. */
export function Status({ t, language, monitor: { status, lastCheckedAt }, now }: Props) {
  return (
    <p className={`status status-${status}`}>
      <Icon name={status === 'ACTIVE' && !lastCheckedAt ? 'pending' : ICONS[status]} />
      <span>
        {lastCheckedAt ? t(SINCE[status], { when: timeAgo(lastCheckedAt, now, language) }) : t(PENDING[status])}
      </span>
    </p>
  );
}

/** Qué pasa después de un error: se reintenta solo o le toca a la persona. */
export function NextStep({ t, language, monitor: { status, retryAt }, now }: Props) {
  if (status !== 'ERROR') return null;
  return (
    <p className="next">
      {retryAt ? t('status.retry', { when: timeUntil(retryAt, now, language) }) : t('status.reselect')}
    </p>
  );
}
