import { getPlanLimits, type Locale, type PlanTier } from '@nylo/shared';
import { useState } from 'react';
import { Frame } from '../components/Frame.tsx';
import { DetailSkeleton, ListSkeleton, ProductsSkeleton } from '../components/Skeleton.tsx';
import { translator } from '../i18n/index.ts';
import type { Actions, Patch } from '../lib/manage.ts';
import type { HistoryEntry, Monitor } from '../lib/monitors.ts';
import { parseRoute, usePath } from '../lib/route.ts';
import { MonitorDetail } from '../pages/MonitorDetail.tsx';
import { MonitorList } from '../pages/MonitorList.tsx';
import { Products } from '../pages/Products.tsx';
import { examples } from './examples.ts';
import './example.css';

const HOUR = 3_600_000;
const now = Date.now();
const ago = (hours: number) => new Date(now - hours * HOUR).toISOString();

function monitorsFor(plan: PlanTier): Monitor[] {
  let free = getPlanLimits(plan).maxActiveMonitors;
  return examples.map(({ title, rule, status, checked, retry, values }, index) => ({
    id: String(index + 1),
    url: `https://tienda-ejemplo.test/producto/${index + 1}`,
    title,
    alertRule: rule,
    lastValue: values.at(-1)?.[1] ?? '',
    lastCheckedAt: checked === null ? null : ago(checked),
    intervalHours: 24,
    status: status === 'ACTIVE' && free-- <= 0 ? 'PAUSED' : status,
    retryAt: retry ? ago(-retry) : null,
  }));
}

/** Imita a `monitor_history`: en la base, este recorte lo hace la migración 0007. */
function historyFor(plan: PlanTier): HistoryEntry[] {
  const limit = (getPlanLimits(plan).historyDays ?? Infinity) * 24;
  return examples.flatMap(({ values }, index) => {
    const entry = (hours: number, value: string, carried: boolean): HistoryEntry => ({
      id: `${index}-${hours}`,
      monitorId: String(index + 1),
      value,
      recordedAt: ago(hours),
      carried,
    });
    const hidden = values.findLast(([hours]) => hours > limit);
    const shown = values.filter(([hours]) => hours <= limit).map(([hours, value]) => entry(hours, value, false));
    return [...(hidden ? [entry(limit, hidden[1], true)] : []), ...shown].toReversed();
  });
}

const PLANS: PlanTier[] = ['FREE', 'PRO', 'AGENCY'];
const LANGUAGES: Locale[] = ['es', 'en'];
const THEMES = ['light', 'dark'];

export default function Example() {
  const route = parseRoute(usePath());
  const [plan, setPlan] = useState<PlanTier>('PRO');
  const [language, setLanguage] = useState<Locale>('es');
  const [loading, setLoading] = useState(false);
  const t = translator(language);
  const [empty, setEmpty] = useState(false);
  const [patches, setPatches] = useState<Record<string, Patch | null>>({});
  const monitors = empty
    ? []
    : monitorsFor(plan).flatMap((monitor) => {
        const patch = patches[monitor.id];
        return patch === null ? [] : [{ ...monitor, ...patch }];
      });
  const actions: Actions = {
    async update(monitorId, patch) {
      const active = monitors.filter(({ status }) => status === 'ACTIVE').length;
      if (patch.status === 'ACTIVE' && active >= getPlanLimits(plan).maxActiveMonitors) {
        throw new Error('PLAN_LIMIT_REACHED');
      }
      setPatches({ ...patches, [monitorId]: { ...patches[monitorId], ...patch } });
    },
    async remove(monitorId) {
      setPatches({ ...patches, [monitorId]: null });
    },
  };
  const history = historyFor(plan);
  const shared = { t, language, plan, now };
  const id = route.page === 'monitor' ? route.id : null;

  const choices = [
    ...PLANS.map((value) => [value, plan === value, () => setPlan(value)] as const),
    ...LANGUAGES.map((value) => [value, language === value, () => setLanguage(value)] as const),
    ...THEMES.map(
      (value) => [value, null, () => document.documentElement.style.setProperty('color-scheme', value)] as const,
    ),
    ['carga', loading, () => setLoading(!loading)] as const,
    ['sin productos', empty, () => setEmpty(!empty)] as const,
  ];

  return (
    <>
      <details className="example">
        <summary aria-label="Opciones de desarrollo">{'dev'}</summary>
        <div>
          <strong>{'Datos de ejemplo'}</strong>
          {choices.map(([label, pressed, choose]) => (
            <button key={label} type="button" aria-pressed={pressed ?? undefined} onClick={choose}>
              {label}
            </button>
          ))}
        </div>
      </details>
      <Frame t={t} language={language} account={{ plan }}>
        {loading ? (
          id !== null ? <DetailSkeleton /> : route.page === 'products' ? <ProductsSkeleton /> : <ListSkeleton />
        ) : route.page === 'products' ? (
          <Products key="products" {...shared} monitors={monitors} actions={actions} />
        ) : id === null ? (
          <MonitorList key="list" {...shared} monitors={monitors} history={history} />
        ) : (
          <MonitorDetail
            key={id}
            {...shared}
            actions={actions}
            monitor={monitors.find((monitor) => monitor.id === id) ?? null}
            history={history.filter(({ monitorId }) => monitorId === id)}
          />
        )}
      </Frame>
    </>
  );
}
