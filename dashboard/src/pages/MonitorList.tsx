import type { Locale } from '@nylo/shared';
import { type MouseEvent, type ReactNode, useId, useState } from 'react';
import { Before, Move } from '../components/Before.tsx';
import { Icon } from '../components/Icon.tsx';
import { Link } from '../components/Link.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import { Photo } from '../components/Photo.tsx';
import { Pointed, usePointed } from '../components/Pointed.tsx';
import { PriceTag } from '../components/PriceTag.tsx';
import { QuickAction } from '../components/QuickAction.tsx';
import { Status } from '../components/Status.tsx';
import { ValueLine } from '../components/ValueLine.tsx';
import type { Translate } from '../i18n/index.ts';
import { formatReading, timeAgo, timeUntil } from '../lib/format.ts';
import type { Actions } from '../lib/manage.ts';
import type { HistoryEntry, Monitor } from '../lib/monitors.ts';
import { monitorPath, navigate } from '../lib/route.ts';
import { groupRows, lineDays, lineStart, type Row, timeline } from '../lib/series.ts';

interface Props {
  t: Translate;
  language: Locale;
  plan: string;
  monitors: Monitor[];
  history: HistoryEntry[];
  now: number;
  actions: Actions;
}

/** De arriba abajo, según lo que pide a la persona: arreglar, enterarse o nada. */
export function MonitorList({ t, language, plan, monitors, history, now, actions }: Props) {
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
        // Plegado si hay noticias; si no, es lo único que contar y se abre solo.
        <Reveal
          title={many('failing', failing.length)}
          help={t('list.failingHelp')}
          startOpen={changed.length === 0}
        >
          <ul>
            {failing.map((row) => (
              <FailingCard key={row.monitor.id} {...shared} row={row} actions={actions} />
            ))}
          </ul>
        </Reveal>
      )}
      {changed.length > 0 && (
        <section className="changed">
          <h2>
            <Icon name="change" />
            {t('list.group.changed')}
          </h2>
          <ul>
            {changed.map((row) => (
              <ChangedCard key={row.monitor.id} {...shared} row={row} />
            ))}
          </ul>
        </section>
      )}
      {rest.length > 0 && (
        <section className="ticket rest">
          <h2>
            <Icon name="list" />
            {t('list.group.rest')}
          </h2>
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

interface RevealProps {
  title: string;
  help: string;
  startOpen: boolean;
  children: ReactNode;
}

/** Lo que falla, en una línea que se abre y se vuelve a cerrar. */
function Reveal({ title, help, startOpen, children }: RevealProps) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <section className="panel failing">
      <h2>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span className="tile tile-danger">
            <Icon name="error" />
          </span>
          {title}
          <Icon name="next" />
        </button>
      </h2>
      <div className="reveal" id={id}>
        <div>
          <p>{help}</p>
          {children}
        </div>
      </div>
    </section>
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

/** Desde cuándo falla, qué se sabe y qué toca hacer, con su botón al lado. */
function FailingCard({ t, language, row: { monitor, current }, now, actions }: RowProps & { actions: Actions }) {
  const { lastCheckedAt, retryAt } = monitor;
  return (
    <li className="opens">
      <div className="named">
        <Photo {...monitor} />
        <Name monitor={monitor} />
      </div>
      <ul className="facts">
        <li>
          <Icon name="pending" />
          {lastCheckedAt
            ? t('status.unreadSince', { when: timeAgo(lastCheckedAt, now, language) })
            : t('status.unread')}
        </li>
        <li>
          <Icon name="tag" />
          <span>
            {t('list.latestIs')} <strong>{formatReading(t, language, current)}</strong>
          </span>
        </li>
      </ul>
      <p className="todo">
        <Icon name={retryAt ? 'refresh' : 'target'} />
        {retryAt ? t('status.retry', { when: timeUntil(retryAt, now, language) }) : t('status.reselect')}
      </p>
      <div className="actions">
        <QuickAction t={t} monitor={monitor} actions={actions} main />
        <a className="button button-quiet" href={monitor.url} target="_blank" rel="noreferrer">
          <Icon name="out" />
          {t('products.openStore')}
        </a>
      </div>
    </li>
  );
}

/** La noticia: el producto en su escaparate, con el valor nuevo en la etiqueta que cuelga. */
function ChangedCard({ t, language, row, since, days, now }: RowProps) {
  const { monitor, current, before, changedAt } = row;
  return (
    <li className="opens">
      <article className="news">
        <div className="stage-photo">
          {monitor.photo && <img className="backdrop" src={monitor.photo} alt="" />}
          <Photo {...monitor} />
          <PriceTag t={t} language={language} current={current} before={before} hot id={monitor.id} />
        </div>
        <div>
          <Name monitor={monitor} />
          <Move
            t={t}
            language={language}
            before={before}
            current={current}
            when={timeAgo(new Date(changedAt).toISOString(), now, language)}
          />
          <figure>
            <Spark t={t} language={language} row={row} since={since} now={now} area />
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
          <Status t={t} language={language} monitor={monitor} now={now} />
        </div>
      </article>
    </li>
  );
}

function RestRow({ t, language, row, since, now }: RowProps) {
  const { monitor, current, before } = row;
  return (
    <li className="opens">
      <Photo {...monitor} />
      <Name monitor={monitor} />
      <p className="value">{formatReading(t, language, current)}</p>
      <Status t={t} language={language} monitor={monitor} now={now} />
      <Spark t={t} language={language} row={row} since={since} now={now} />
      <Before t={t} language={language} before={before} current={current} />
      <Icon name="next" />
    </li>
  );
}

/** La línea pequeña. Al señalarla dice el valor de ese día; un clic de ratón abre el detalle, como el resto de la fila. */
function Spark({ t, language, row: { monitor, history, group }, since, now, area = false }: Omit<RowProps, 'days'> & { area?: boolean }) {
  const { pointed, handlers } = usePointed(since, now);
  const segments = timeline(monitor.alertRule, history, since, knownUntil(monitor, now));
  const open = ({ nativeEvent }: MouseEvent) => {
    if ((nativeEvent as PointerEvent).pointerType === 'mouse') navigate(monitorPath(monitor.id));
  };
  return (
    // Con teclado, la fila se abre desde su enlace; este clic es un atajo para el ratón.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="spark" {...handlers} onClick={open}>
      <ValueLine segments={segments} since={since} now={now} hot={group === 'changed'} area={area} />
      <Pointed t={t} language={language} segments={segments} since={since} now={now} pointed={pointed} />
    </div>
  );
}

/** Un monitor activo sigue al día; los demás, solo hasta su última revisión. */
export const knownUntil = ({ status, lastCheckedAt }: Monitor, now: number) =>
  status === 'ACTIVE' || !lastCheckedAt ? now : Date.parse(lastCheckedAt);
