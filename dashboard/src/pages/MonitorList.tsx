import type { Locale } from '@nylo/shared';
import { Before } from '../components/Before.tsx';
import { Icon } from '../components/Icon.tsx';
import { Link } from '../components/Link.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import { NextStep, Status } from '../components/Status.tsx';
import { ValueLine } from '../components/ValueLine.tsx';
import type { Translate } from '../i18n/index.ts';
import { formatReading } from '../lib/format.ts';
import type { HistoryEntry, Monitor } from '../lib/monitors.ts';
import { monitorPath } from '../lib/route.ts';
import { groupRows, lineDays, lineStart, type Row, timeline } from '../lib/series.ts';

interface Props {
  t: Translate;
  language: Locale;
  plan: string;
  monitors: Monitor[];
  history: HistoryEntry[];
  now: number;
}

const GROUPS = [
  ['failing', 'error'],
  ['changed', 'change'],
  ['rest', 'list'],
] as const;

export function MonitorList({ t, language, plan, monitors, history, now }: Props) {
  const groups = groupRows(monitors, history, now);
  const parts = (['failing', 'changed'] as const)
    .filter((group) => groups[group].length > 0)
    .map((group) => t(`list.${group}`, { n: groups[group].length }));
  const [a, b] = parts;
  const title = monitors.length === 0 ? t('list.empty') : a ? (b ? t('list.both', { a, b }) : a) : t('list.quiet');

  return (
    <div className="ticket">
      <PageTitle app={t('app.name')} text={title} />
      {monitors.length > 0 && <p className="hint">{t('list.lines', { days: lineDays(plan) })}</p>}
      {GROUPS.filter(([group]) => groups[group].length > 0).map(([group, icon]) => (
        <section key={group} className={`group group-${group}`}>
          <h2>
            <Icon name={icon} />
            {t(`list.group.${group}`)}
          </h2>
          <ul>
            {groups[group].map((row) => (
              <MonitorRow key={row.monitor.id} t={t} language={language} row={row} since={lineStart(plan, now)} now={now} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

interface RowProps {
  t: Translate;
  language: Locale;
  row: Row;
  since: number;
  now: number;
}

function MonitorRow({ t, language, row, since, now }: RowProps) {
  const { monitor, history, group, current, before } = row;
  return (
    <li className="row">
      <h3>
        <Link to={monitorPath(monitor.id)}>{monitor.title}</Link>
      </h3>
      <p className={group === 'changed' ? 'value value-hot' : 'value'}>{formatReading(t, language, current)}</p>
      <Status t={t} language={language} monitor={monitor} now={now} />
      <NextStep t={t} language={language} monitor={monitor} now={now} />
      <div className="spark">
        <ValueLine
          segments={timeline(monitor.alertRule, history, since, knownUntil(monitor, now))}
          since={since}
          now={now}
          hot={group === 'changed'}
        />
      </div>
      <Before t={t} language={language} before={before} current={current} />
    </li>
  );
}

/** Un monitor activo sigue al día; los demás, solo hasta su última revisión. */
export const knownUntil = ({ status, lastCheckedAt }: Monitor, now: number) =>
  status === 'ACTIVE' || !lastCheckedAt ? now : Date.parse(lastCheckedAt);
