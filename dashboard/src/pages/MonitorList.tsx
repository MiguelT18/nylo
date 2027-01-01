import type { Locale } from '@nylo/shared';
import { Before, Move } from '../components/Before.tsx';
import { Icon } from '../components/Icon.tsx';
import { Link } from '../components/Link.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import { NextStep, Status } from '../components/Status.tsx';
import { ValueLine } from '../components/ValueLine.tsx';
import type { Translate } from '../i18n/index.ts';
import { formatReading, timeAgo } from '../lib/format.ts';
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

/** De arriba abajo, según lo que pide a la persona: arreglar, enterarse o nada. */
export function MonitorList({ t, language, plan, monitors, history, now }: Props) {
  const { failing, changed, rest } = groupRows(monitors, history, now);
  const many = (group: 'changed' | 'failing', n: number) => t(`list.${group}.${n === 1 ? 'one' : 'other'}`, { n });
  const title =
    monitors.length === 0
      ? t('list.empty')
      : changed.length > 0
        ? many('changed', changed.length)
        : failing.length > 0
          ? many('failing', failing.length)
          : t('list.quiet');
  const days = lineDays(plan);
  const shared = { t, language, since: lineStart(plan, now), days, now };

  return (
    <div className="overview">
      <header className="intro">
        <PageTitle app={t('app.name')} text={title} />
        <p>{t(monitors.length === 0 ? 'list.emptyHelp' : 'list.lead')}</p>
      </header>
      {failing.length > 0 && (
        <section className="failing">
          <h2>
            <Icon name="error" />
            {t('list.group.failing')}
          </h2>
          <ul>
            {failing.map((row) => (
              <FailingRow key={row.monitor.id} {...shared} row={row} />
            ))}
          </ul>
        </section>
      )}
      {changed.length > 0 && (
        <section className="changed">
          <h2>{t('list.group.changed')}</h2>
          <ul>
            {changed.map((row) => (
              <ChangedCard key={row.monitor.id} {...shared} row={row} />
            ))}
          </ul>
        </section>
      )}
      {rest.length > 0 && (
        <section className="ticket rest">
          <h2>{t('list.group.rest')}</h2>
          <p className="hint">{t('list.lines', { days })}</p>
          <p className="columns" aria-hidden="true">
            <span>{t('list.product')}</span>
            <span>{t('detail.chart', { days })}</span>
            <span>{t('list.latest')}</span>
          </p>
          <ul>
            {rest.map((row) => (
              <RestRow key={row.monitor.id} {...shared} row={row} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

interface RowProps {
  t: Translate;
  language: Locale;
  row: Row;
  since: number;
  days: number;
  now: number;
}

const Name = ({ monitor }: { monitor: Monitor }) => (
  <h3>
    <Link to={monitorPath(monitor.id)}>{monitor.title}</Link>
  </h3>
);

/** Qué falla y qué toca hacer. El valor va rotulado: no es el de hoy. */
function FailingRow({ t, language, row: { monitor, current }, now }: RowProps) {
  return (
    <li className="opens">
      <Name monitor={monitor} />
      <Status t={t} language={language} monitor={monitor} now={now} />
      <NextStep t={t} language={language} monitor={monitor} now={now} />
      <p className="latest">
        <span>{t('list.latest')}</span>
        <strong>{formatReading(t, language, current)}</strong>
      </p>
      <Icon name="next" />
    </li>
  );
}

/** La noticia: una etiqueta de precio con el valor nuevo en grande. */
function ChangedCard({ t, language, row, since, days, now }: RowProps) {
  const { monitor, current, before, changedAt } = row;
  return (
    <li className="opens">
      <article className="tag">
        <Name monitor={monitor} />
        <p className="value">{formatReading(t, language, current)}</p>
        <Move t={t} language={language} before={before} current={current} />
        <figure>
          <Spark row={row} since={since} now={now} />
          <figcaption>
            {current.kind === 'stock' &&
              (['IN_STOCK', 'OUT_OF_STOCK'] as const).map((state) => (
                <span key={state}>
                  <i className={`key-stock key-${state}`} />
                  {t(`stock.${state}`)}
                </span>
              ))}
            <span>{t(current.kind === 'stock' ? 'list.days' : 'detail.chart', { days })}</span>
          </figcaption>
        </figure>
        <p className="when">
          {t('list.changedAt', { when: timeAgo(new Date(changedAt).toISOString(), now, language) })}
        </p>
        <Status t={t} language={language} monitor={monitor} now={now} />
        <span className="more" aria-hidden="true">
          {t('list.open')}
          <Icon name="next" />
        </span>
      </article>
    </li>
  );
}

function RestRow({ t, language, row, since, now }: RowProps) {
  const { monitor, current, before } = row;
  return (
    <li className="opens">
      <Name monitor={monitor} />
      <p className="value">{formatReading(t, language, current)}</p>
      <Status t={t} language={language} monitor={monitor} now={now} />
      <Spark row={row} since={since} now={now} />
      <Before t={t} language={language} before={before} current={current} />
      <Icon name="next" />
    </li>
  );
}

function Spark({ row: { monitor, history }, since, now }: Pick<RowProps, 'row' | 'since' | 'now'>) {
  return (
    <div className="spark">
      <ValueLine
        segments={timeline(monitor.alertRule, history, since, knownUntil(monitor, now))}
        since={since}
        now={now}
      />
    </div>
  );
}

/** Un monitor activo sigue al día; los demás, solo hasta su última revisión. */
export const knownUntil = ({ status, lastCheckedAt }: Monitor, now: number) =>
  status === 'ACTIVE' || !lastCheckedAt ? now : Date.parse(lastCheckedAt);
