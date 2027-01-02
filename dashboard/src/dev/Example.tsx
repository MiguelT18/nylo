import type { PendingLink } from '@nylo/session';
import { getPlanLimits, type Locale, type PlanTier } from '@nylo/shared';
import { useRef, useState } from 'react';
import { AccountMenu } from '../components/AccountMenu.tsx';
import { Frame } from '../components/Frame.tsx';
import { LanguageSwitch } from '../components/LanguageSwitch.tsx';
import { AccountSkeleton, DetailSkeleton, ListSkeleton, ProductsSkeleton } from '../components/Skeleton.tsx';
import { translator } from '../i18n/index.ts';
import type { Actions } from '../lib/manage.ts';
import type { HistoryEntry, Monitor } from '../lib/monitors.ts';
import { parseRoute, usePath } from '../lib/route.ts';
import { useTheme } from '../lib/theme.ts';
import { Access } from '../pages/Access.tsx';
import { MonitorDetail } from '../pages/MonitorDetail.tsx';
import { MonitorList } from '../pages/MonitorList.tsx';
import { Products } from '../pages/Products.tsx';
import { Settings } from '../pages/Settings.tsx';
import { examples } from './examples.ts';
import './example.css';

const HOUR = 3_600_000;
const now = Date.now();
const ago = (hours: number) => new Date(now - hours * HOUR).toISOString();

function monitorsFor(plan: PlanTier): Monitor[] {
  let free = getPlanLimits(plan).maxActiveMonitors;
  return examples.map(({ title, rule, status, checked, retry, values, photo }, index) => ({
    id: String(index + 1),
    url: `https://tienda-ejemplo.test/producto/${index + 1}`,
    title,
    alertRule: rule,
    lastValue: values.at(-1)?.[1] ?? '',
    lastCheckedAt: checked === null ? null : ago(checked),
    intervalHours: 24,
    status: status === 'ACTIVE' && free-- <= 0 ? 'PAUSED' : status,
    retryAt: retry ? ago(-retry) : null,
    photo: photo ?? null,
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

type Patches = Record<string, Partial<Monitor> | null>;

const EMAIL = 'ejemplo@tienda.test';
const ACCESS = ['entrar', 'enviado', 'caducada', 'enlace usado', 'falla Google'] as const;

interface Choice {
  label: string;
  isOn: boolean;
  choose: () => void;
}

/** Opciones que se excluyen entre sí, con su título delante. */
const Choices = ({ title, options }: { title: string; options: Choice[] }) => (
  <fieldset>
    <legend>{title}</legend>
    {options.map(({ label, isOn, choose }) => (
      <label key={label}>
        <input type="radio" name={`dev-${title}`} checked={isOn} onChange={choose} />
        {label}
      </label>
    ))}
  </fieldset>
);

export default function Example() {
  const route = parseRoute(usePath());
  const [plan, setPlan] = useState<PlanTier>('PRO');
  const [language, setLanguage] = useState<Locale>('es');
  const [access, setAccess] = useState<(typeof ACCESS)[number] | null>(null);
  const [pending, setPending] = useState<PendingLink | null>(null);
  const [loading, setLoading] = useState(false);
  const theme = useTheme();
  const t = translator(language);
  const [empty, setEmpty] = useState(false);
  const [patches, setPatches] = useState<Patches>({});
  // Como en la base: el cambio se guarda ya y se ve al volver a leer.
  const saved = useRef<Patches>({});
  const checked = useRef<Record<string, number>>({});
  const monitors = empty
    ? []
    : monitorsFor(plan).flatMap((monitor) => {
        const patch = patches[monitor.id];
        return patch === null ? [] : [{ ...monitor, ...patch }];
      });
  const full = monitors.filter(({ status }) => status === 'ACTIVE').length >= getPlanLimits(plan).maxActiveMonitors;
  const save = (monitorId: string, patch: Partial<Monitor>) => {
    saved.current = { ...saved.current, [monitorId]: { ...saved.current[monitorId], ...patch } };
  };
  const actions: Actions = {
    async update(monitorId, patch) {
      if (patch.status === 'ACTIVE' && full) throw new Error('PLAN_LIMIT_REACHED');
      save(monitorId, patch);
    },
    async updateIntervals(ids, intervalHours) {
      for (const monitorId of ids) save(monitorId, { intervalHours });
    },
    async remove(monitorId) {
      saved.current = { ...saved.current, [monitorId]: null };
    },
    // Imita al motor de revisión (T-006): no visita ninguna tienda.
    async check(monitorId) {
      if (Date.now() - (checked.current[monitorId] ?? 0) < 60_000) return 'wait';
      await new Promise((resolve) => setTimeout(resolve, 1500));
      checked.current[monitorId] = Date.now();
      const monitor = monitors.find((one) => one.id === monitorId);
      if (monitor?.status === 'ERROR' && !monitor.retryAt) return 'failed';
      const fits = monitor?.status === 'ACTIVE' || !full;
      save(monitorId, { status: fits ? 'ACTIVE' : 'PAUSED', lastCheckedAt: new Date().toISOString(), retryAt: null });
      return fits ? 'ok' : 'paused';
    },
    async refresh() {
      setPatches(saved.current);
    },
  };
  const history = historyFor(plan);
  const shared = { t, language, plan, now };
  const id = route.page === 'monitor' ? route.id : null;

  const show = (value: (typeof ACCESS)[number] | null) => {
    setAccess(value);
    setPending(value === 'enviado' ? { email: EMAIL, sentAt: Date.now() } : null);
  };

  return (
    <>
      <button className="dev" type="button" popoverTarget="dev" aria-label="Opciones de desarrollo">
        {'dev'}
      </button>
      <section id="dev" className="dev-menu" popover="auto" aria-labelledby="dev-title">
        <h2 id="dev-title">{'Datos de ejemplo'}</h2>
        <p>{'Solo en desarrollo: no toca ninguna cuenta.'}</p>
        <Choices
          title="Pantalla"
          options={[
            { label: 'panel', isOn: access === null, choose: () => show(null) },
            ...ACCESS.map((value) => ({ label: value, isOn: access === value, choose: () => show(value) })),
          ]}
        />
        <Choices
          title="Plan"
          options={(['FREE', 'PRO', 'AGENCY'] as const).map((value) => ({
            label: translator('es')(`plans.name.${value}`),
            isOn: plan === value,
            choose: () => setPlan(value),
          }))}
        />
        <Choices
          title="Tema"
          options={([['sistema', null], ['claro', 'light'], ['oscuro', 'dark']] as const).map(([label, value]) => ({
            label,
            isOn: theme.choice === value,
            choose: () => theme.choose(value),
          }))}
        />
        <Choices
          title="Idioma"
          options={([['español', 'es'], ['inglés', 'en']] as const).map(([label, value]) => ({
            label,
            isOn: language === value,
            choose: () => setLanguage(value),
          }))}
        />
        <fieldset>
          <legend>{'Simular'}</legend>
          <label>
            <input type="checkbox" checked={loading} onChange={() => setLoading(!loading)} />
            {'cargando'}
          </label>
          <label>
            <input type="checkbox" checked={empty} onChange={() => setEmpty(!empty)} />
            {'sin productos'}
          </label>
        </fieldset>
      </section>
      <Frame
        t={t}
        language={language}
        nav={!access}
        corner={
          access ? (
            <LanguageSwitch t={t} language={language} onChange={setLanguage} />
          ) : (
            <AccountMenu
              t={t}
              language={language}
              plan={loading ? undefined : plan}
              onLanguage={setLanguage}
              onSignOut={async () => setAccess('entrar')}
            />
          )
        }
      >
        {access ? (
          <Access
            key={access}
            t={t}
            reason={access === 'caducada' ? 'expired' : access === 'enlace usado' ? 'badLink' : access === 'falla Google' ? 'googleFailed' : null}
            pending={pending}
            // No envía nada: solo enseña qué se ve después.
            send={async (email) => {
              await new Promise((resolve) => setTimeout(resolve, 700));
              setPending({ email, sentAt: Date.now() });
              return null;
            }}
            enterWithGoogle={async () => {
              setAccess(null);
              return null;
            }}
            onChangeEmail={() => setPending(null)}
          />
        ) : loading ? (
          route.page === 'account' ? <AccountSkeleton /> : id !== null ? <DetailSkeleton /> : route.page === 'products' ? <ProductsSkeleton /> : <ListSkeleton />
        ) : route.page === 'account' ? (
          <Settings
            t={t}
            language={language}
            account={{ email: EMAIL, plan, language, activeMonitors: monitors.filter(({ status }) => status === 'ACTIVE').length }}
            onLanguage={setLanguage}
            onSignOut={async () => setAccess('entrar')}
          />
        ) : route.page === 'products' ? (
          <Products key="products" {...shared} monitors={monitors} actions={actions} />
        ) : id === null ? (
          <MonitorList key="list" {...shared} monitors={monitors} history={history} actions={actions} />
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
