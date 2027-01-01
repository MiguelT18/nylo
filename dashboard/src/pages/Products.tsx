import { getPlanLimits, type Locale, readValue } from '@nylo/shared';
import { EditProduct } from '../components/EditProduct.tsx';
import { Link } from '../components/Link.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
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

/** Todos los productos que la persona eligió vigilar, para cambiarlos. */
export function Products({ t, language, plan, monitors, now, actions }: Props) {
  const empty = monitors.length === 0;
  const count = monitors.filter(({ status }) => status === 'ACTIVE').length;
  return (
    <div className="ticket products">
      <PageTitle app={t('app.name')} text={t(empty ? 'list.empty' : 'nav.monitors')} />
      <p className="hint">{t(empty ? 'list.emptyHelp' : 'products.lead')}</p>
      <p className="usage">{t('list.usage', { count, max: getPlanLimits(plan).maxActiveMonitors })}</p>
      <ul>
        {monitors.map((monitor) => (
          <li key={monitor.id}>
            <h2>
              <Link to={monitorPath(monitor.id)}>{monitor.title}</Link>
            </h2>
            <p className="value">{formatReading(t, language, readValue(monitor.alertRule, monitor.lastValue))}</p>
            <Status t={t} language={language} monitor={monitor} now={now} />
            <p className="every">{t('monitors.interval.everyHours', { hours: monitor.intervalHours })}</p>
            <EditProduct t={t} language={language} plan={plan} monitor={monitor} actions={actions} />
          </li>
        ))}
      </ul>
    </div>
  );
}
