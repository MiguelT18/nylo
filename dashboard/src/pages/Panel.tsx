import type { Account } from '@nylo/session';
import { loadAccount } from '@nylo/session';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Frame } from '../components/Frame.tsx';
import { Notice } from '../components/Notice.tsx';
import { DetailSkeleton, ListSkeleton, ProductsSkeleton } from '../components/Skeleton.tsx';
import { type Key, readLanguage, translator } from '../i18n/index.ts';
import { actionsFor } from '../lib/manage.ts';
import { type HistoryEntry, loadHistory, loadMonitor, loadMonitors, type Monitor } from '../lib/monitors.ts';
import { type LoadProblem, problemOf } from '../lib/problem.ts';
import { parseRoute, usePath } from '../lib/route.ts';
import { lineDays } from '../lib/series.ts';
import { MonitorDetail } from './MonitorDetail.tsx';
import { MonitorList } from './MonitorList.tsx';
import { Products } from './Products.tsx';

interface Loaded {
  account: Account;
  monitors: Monitor[];
  history: HistoryEntry[];
  now: number;
}

const PROBLEMS: Record<LoadProblem, Key> = {
  expired: 'errors.UNAUTHORIZED',
  offline: 'auth.offline',
  failed: 'common.error',
};

/** Con `id`, un producto con todo su historial; sin él, todos con lo que dibuja la línea. */
async function load(client: SupabaseClient, id: string | null): Promise<Loaded> {
  const [account, monitors, history] = await Promise.all([
    loadAccount(client),
    id === null ? loadMonitors(client) : loadMonitor(client, id).then((monitor) => (monitor ? [monitor] : [])),
    id === null ? loadHistory(client, { days: lineDays('AGENCY') }) : Promise.resolve([]),
  ]);
  return {
    account,
    monitors,
    history: id !== null && monitors.length > 0 ? await loadHistory(client, { monitorId: id }) : history,
    now: Date.now(),
  };
}

export function Panel({ client }: { client: SupabaseClient }) {
  const route = parseRoute(usePath());
  const products = route.page === 'products';
  const id = route.page === 'monitors' || products ? null : route.page === 'monitor' ? route.id : '';
  // Novedades y productos comparten datos: pasar de una a otra no vuelve a cargar.
  return <Page key={id} client={client} id={id} products={products} />;
}

function Page({ client, id, products }: { client: SupabaseClient; id: string | null; products: boolean }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<LoadProblem | null>(null);
  const language = loaded?.account.language ?? readLanguage();
  const t = translator(language);
  const loading = !loaded && !problem;

  const refresh = useCallback(
    () =>
      load(client, id).then(
        (next) => {
          setProblem(null);
          setLoaded(next);
        },
        (error: unknown) => setProblem(problemOf(error)),
      ),
    [client, id],
  );
  useEffect(() => void refresh(), [refresh]);
  const actions = useMemo(() => actionsFor(client, refresh), [client, refresh]);

  return (
    <Frame t={t} language={language} account={loaded?.account}>
      {problem && (
        <Notice text={t(PROBLEMS[problem])}>
          {problem !== 'expired' && (
            <button className="button" type="button" onClick={refresh}>
              {t('common.retry')}
            </button>
          )}
        </Notice>
      )}
      <output className="visually-hidden">{loading && t('common.loading')}</output>
      {loading && (id !== null ? <DetailSkeleton /> : products ? <ProductsSkeleton /> : <ListSkeleton />)}
      {loaded && id === null && !products && (
        <MonitorList t={t} language={language} plan={loaded.account.plan} {...loaded} actions={actions} />
      )}
      {loaded && products && (
        <Products
          t={t}
          language={language}
          plan={loaded.account.plan}
          monitors={loaded.monitors}
          now={loaded.now}
          actions={actions}
        />
      )}
      {loaded && id !== null && (
        <MonitorDetail
          t={t}
          language={language}
          plan={loaded.account.plan}
          monitor={loaded.monitors[0] ?? null}
          history={loaded.history}
          now={loaded.now}
          actions={actions}
        />
      )}
    </Frame>
  );
}
