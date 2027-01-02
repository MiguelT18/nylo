import { getPlanLimits, type Locale, readValue } from '@nylo/shared';
import { EveryAll } from '../components/EveryAll.tsx';
import { Icon } from '../components/Icon.tsx';
import { Link } from '../components/Link.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import { Photo } from '../components/Photo.tsx';
import { tierOf } from '../components/Plan.tsx';
import { ProductMenu } from '../components/ProductMenu.tsx';
import { Status } from '../components/Status.tsx';
import type { Translate } from '../i18n/index.ts';
import { formatReading } from '../lib/format.ts';
import type { Actions } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { monitorPath } from '../lib/route.ts';

interface Props {
  t: Translate;
  language: Locale;
  plan: string;
  monitors: Monitor[];
  now: number;
  actions: Actions;
}

const GROUPS = [
  ['ACTIVE', 'active', 'ok'],
  ['ERROR', 'failing', 'error'],
  ['PAUSED', 'paused', 'paused'],
] as const;

/** Todos los productos que la persona eligió vigilar, separados por lo que Nylo está haciendo con ellos. */
export function Products({ t, language, plan, monitors, now, actions }: Props) {
  const empty = monitors.length === 0;
  const count = monitors.filter(({ status }) => status === 'ACTIVE').length;
  const max = getPlanLimits(plan).maxActiveMonitors;
  const tier = tierOf(plan);
  const planName = t(`plans.name.${tier}`);
  return (
    <div className="overview products">
      <header className="intro intro-split">
        <div>
          <PageTitle app={t('app.name')} text={t(empty ? 'list.empty' : 'nav.monitors')} />
          <p>{t(empty ? 'list.emptyHelp' : 'products.lead')}</p>
        </div>
        <div className={`panel usage plan-${tier}`}>
          <p>
            <Icon name="eye" />
            {t('list.usage', { count, max })}
          </p>
          <span className="meter" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (count / max) * 100)}%` }} />
          </span>
        </div>
      </header>
      {monitors.length > 1 && <EveryAll t={t} plan={plan} monitors={monitors} actions={actions} />}
      {GROUPS.map(([status, group, icon]) => {
        const own = monitors.filter((monitor) => monitor.status === status);
        if (own.length === 0) return null;
        return (
          <section key={status} className={`${status === 'ACTIVE' ? 'ticket' : 'panel'} group group-${group}`}>
            <h2>
              <Icon name={icon} />
              {t(`products.${group}`)}
              <span className="count">{own.length}</span>
            </h2>
            {status === 'PAUSED' && (
              <p>{t(count >= max ? 'products.pausedFull' : 'products.pausedHelp', { plan: planName })}</p>
            )}
            <ul>
              {own.map((monitor) => (
                <li key={monitor.id} className="opens">
                  <Photo {...monitor} />
                  <h3>
                    <Link to={monitorPath(monitor.id)}>{monitor.title}</Link>
                  </h3>
                  <p className="value">{formatReading(t, language, readValue(monitor.alertRule, monitor.lastValue))}</p>
                  <Status t={t} language={language} monitor={monitor} now={now} />
                  {status !== 'PAUSED' && (
                    <p className="every">
                      <Icon name="pending" />
                      {t('monitors.interval.everyHours', { hours: monitor.intervalHours })}
                    </p>
                  )}
                  <ProductMenu t={t} plan={plan} monitor={monitor} actions={actions} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
