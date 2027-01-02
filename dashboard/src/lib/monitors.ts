import type { AlertRule, IntervalHours, MonitorStatus } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Monitor {
  id: string;
  url: string;
  title: string;
  alertRule: AlertRule;
  lastValue: string;
  /** Última revisión con éxito; `null` si nunca se revisó. */
  lastCheckedAt: string | null;
  intervalHours: IntervalHours;
  status: MonitorStatus;
  /** En `ERROR`, `null` significa que ya no se reintenta solo. */
  retryAt: string | null;
  /** JPEG pequeño incrustado, o `null` si no le puso foto. */
  photo: string | null;
}

export interface HistoryEntry {
  id: string;
  monitorId: string;
  value: string;
  recordedAt: string;
  /** Ya regía al empezar el plazo visible; `recordedAt` es ese comienzo, no su fecha real. */
  carried: boolean;
}

const COLUMNS =
  'id, url, title, alertRule:alert_rule, lastValue:last_value, lastCheckedAt:last_checked_at, intervalHours:interval_hours, status, retryAt:retry_at, photo';
/** Lo máximo que devuelve la API de una vez: `max_rows` en supabase/config.jsonc. */
const PAGE = 1000;
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** Pide páginas hasta que una llega incompleta. */
async function readAll<Row>(readPage: (from: number, to: number) => PromiseLike<{ data: Row[] }>): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    // Cada página depende de si la anterior llegó llena.
    // oxlint-disable-next-line no-await-in-loop
    const { data } = await readPage(rows.length, rows.length + PAGE - 1);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** RLS solo devuelve los monitores de la sesión. */
export const loadMonitors = (client: SupabaseClient): Promise<Monitor[]> =>
  readAll((from, to) =>
    client
      .from('monitors')
      .select(COLUMNS)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to)
      .overrideTypes<Monitor[], { merge: false }>()
      .throwOnError(),
  );

/** `null` si no existe o es de otra cuenta: para quien mira es lo mismo. */
export async function loadMonitor(client: SupabaseClient, id: string): Promise<Monitor | null> {
  if (!UUID.test(id)) return null;
  const { data } = await client.from('monitors').select(COLUMNS).eq('id', id).maybeSingle<Monitor>().throwOnError();
  return data;
}

interface HistoryRange {
  /** Sin él, el de todos los monitores de la cuenta. */
  monitorId?: string;
  /** Sin él, todo lo que permite el plan. */
  days?: number;
}

/** Del más reciente al más antiguo. La base oculta lo que el plan no deja ver. */
export const loadHistory = (client: SupabaseClient, { monitorId, days }: HistoryRange): Promise<HistoryEntry[]> =>
  readAll(async (from, to) => {
    const { data } = await client
      .rpc('monitor_history', { p_monitor_id: monitorId ?? null, p_days: days ?? null })
      .select('id, monitorId:monitor_id, value, recordedAt:recorded_at, carried')
      .order('recorded_at', { ascending: false })
      .order('id')
      .range(from, to)
      .throwOnError();
    return { data: data as HistoryEntry[] };
  });
