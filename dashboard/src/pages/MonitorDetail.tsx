import { getPlanLimits, type Locale, readValue } from '@nylo/shared';
import { useState } from 'react';
import { Chart } from '../components/Chart.tsx';
import { Icon } from '../components/Icon.tsx';
import { Link } from '../components/Link.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import { PhotoButton } from '../components/PhotoButton.tsx';
import { PriceTag } from '../components/PriceTag.tsx';
import { ProductMenu } from '../components/ProductMenu.tsx';
import { QuickAction } from '../components/QuickAction.tsx';
import { HistorySkeleton } from '../components/Skeleton.tsx';
import { NextStep, Status } from '../components/Status.tsx';
import type { Translate } from '../i18n/index.ts';
import { csvName, historyCsv } from '../lib/csv.ts';
import { formatDay, formatReading, formatTime } from '../lib/format.ts';
import type { Actions } from '../lib/manage.ts';
import type { HistoryEntry, Monitor } from '../lib/monitors.ts';
import { lineDays, lineStart, summarize, timeline } from '../lib/series.ts';
import { navigate, PRODUCTS_PATH } from '../lib/route.ts';
import { knownUntil } from './MonitorList.tsx';

interface Props {
  t: Translate;
  language: Locale;
  plan: string;
  monitor: Monitor | null;
  history: HistoryEntry[];
  now: number;
  actions: Actions;
  /** Aún falta el historial completo: lo que hay viene de la lista. */
  partial?: boolean;
}

const PAGE = 50;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function MonitorDetail({ t, language, plan, monitor, history, now, actions, partial = false }: Props) {
  const back = (
    <Link to={PRODUCTS_PATH} className="link">
      <Icon name="back" />
      {t('detail.back')}
    </Link>
  );
  if (!monitor) {
    return (
      <div className="overview">
        <header className="intro">
          {back}
          <PageTitle app={t('app.name')} text={t('detail.notFound')} />
        </header>
      </div>
    );
  }

  const { group, current, before } = summarize(monitor, history, now);
  const { historyDays, csvExport } = getPlanLimits(plan);
  const days = lineDays(plan);
  const since = lineStart(plan, now);

  return (
    <div className="overview detail">
      <header className="product">
        <div>
          {back}
          <div className="named">
            <PhotoButton t={t} plan={plan} monitor={monitor} actions={actions} />
            <PageTitle app={t('app.name')} text={monitor.title} />
          </div>
          <Status t={t} language={language} monitor={monitor} now={now} />
          <NextStep t={t} language={language} monitor={monitor} now={now} />
          <div className="actions">
            <QuickAction t={t} monitor={monitor} actions={actions} />
            <a className="button button-quiet" href={monitor.url} target="_blank" rel="noreferrer">
              <Icon name="out" />
              {t('detail.store')}
            </a>
            <ProductMenu
              t={t}
              plan={plan}
              monitor={monitor}
              actions={actions}
              besideQuick
              onRemoved={() => navigate(PRODUCTS_PATH)}
            />
          </div>
        </div>
        <PriceTag t={t} language={language} current={current} before={before} hot={group === 'changed'} id={monitor.id} />
      </header>
      <section className="panel">
        <h2>
          <Icon name="chart" />
          {t('detail.chart', { days })}
        </h2>
        <Chart
          t={t}
          language={language}
          segments={timeline(monitor.alertRule, history, since, knownUntil(monitor, now))}
          since={since}
          now={now}
          days={days}
          hot={group === 'changed'}
        />
      </section>
      <section className="ticket">
        <div className="heading">
          <h2>
            <Icon name="history" />
            {t('detail.history')}
          </h2>
          {csvExport && !partial && (
            <button
              className="button button-quiet"
              type="button"
              onClick={() => download(csvName(monitor.title, new Date()), historyCsv(t, language, monitor, history))}
            >
              <Icon name="download" />
              {t('history.exportCsv')}
            </button>
          )}
        </div>
        {partial ? <HistorySkeleton /> : <HistoryTable t={t} language={language} monitor={monitor} history={history} now={now} />}
        {historyDays !== null && <p className="hint">{t('detail.freeLimit', { days: historyDays })}</p>}
      </section>
    </div>
  );
}

function HistoryTable({ t, language, monitor, history, now }: Omit<Props, 'plan' | 'monitor' | 'actions' | 'partial'> & { monitor: Monitor }) {
  const [shown, setShown] = useState(PAGE);
  if (history.length === 0) return <p className="hint">{t('history.empty')}</p>;
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('detail.date')}</th>
            <th scope="col">{t('detail.value')}</th>
          </tr>
        </thead>
        <tbody>
          {history.slice(0, shown).map(({ id, value, recordedAt, carried }) => {
            const reading = readValue(monitor.alertRule, value);
            const at = Date.parse(recordedAt);
            const day = formatDay(at, now, language);
            return (
              <tr key={id}>
                <td>
                  {carried ? t('detail.beforeDate', { date: day }) : day}
                  {!carried && <small>{formatTime(at, language)}</small>}
                </td>
                <td>
                  <strong>{formatReading(t, language, reading)}</strong>
                  {reading.kind === 'unknown' && <small>{value}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {shown < history.length && (
        <button className="button button-quiet" type="button" onClick={() => setShown(shown + PAGE)}>
          {t('detail.more')}
        </button>
      )}
    </>
  );
}
