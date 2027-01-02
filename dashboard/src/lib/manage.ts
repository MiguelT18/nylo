import type { IntervalHours } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Key } from '../i18n/index.ts';
import type { Monitor } from './monitors.ts';
import { problemOf } from './problem.ts';

export interface Patch {
  title?: string;
  intervalHours?: IntervalHours;
  status?: 'ACTIVE' | 'PAUSED';
  /** `null` la quita. */
  photo?: string | null;
}

/** `blocked`: la tienda no deja que la lean los robots. `wait`: se revisó hace menos de un minuto. `paused`: se lee, pero ya no cabe entre los activos del plan. */
export type CheckResult = 'ok' | 'failed' | 'blocked' | 'wait' | 'paused';

/** Lo que se puede hacer con un producto. Falla si la base no lo acepta. */
export interface Actions {
  update(id: string, patch: Patch): Promise<void>;
  /** La misma frecuencia para varios: o cambian todos o ninguno. */
  updateIntervals(ids: string[], hours: IntervalHours): Promise<void>;
  remove(id: string): Promise<void>;
  /** «Revisar ahora»: la lee el motor de revisión en ese momento. */
  check(id: string): Promise<CheckResult>;
  /** Vuelve a leer los productos. Aparte, para que un diálogo termine de cerrarse antes de que su fila cambie de sitio. */
  refresh(): Promise<void>;
}

/** Solo lo que cambia: la base valida el plan al tocar el estado o la frecuencia. */
export function patchOf(monitor: Monitor, next: Patch): Patch {
  const patch: Patch = {};
  if (next.title && next.title !== monitor.title) patch.title = next.title;
  if (next.intervalHours && next.intervalHours !== monitor.intervalHours) patch.intervalHours = next.intervalHours;
  if (next.status && next.status !== monitor.status) patch.status = next.status;
  if (next.photo !== undefined && next.photo !== monitor.photo) patch.photo = next.photo;
  return patch;
}

/** RLS limita las dos acciones a los productos de la sesión. */
export const actionsFor = (client: SupabaseClient, refresh: () => Promise<void>): Actions => ({
  async update(id, { title, intervalHours, status, photo }) {
    // `single` falla si no había nada que cambiar: el producto ya no existe.
    await client
      .from('monitors')
      .update({ title, interval_hours: intervalHours, status, photo })
      .eq('id', id)
      .select('id')
      .single()
      .throwOnError();
  },
  async updateIntervals(ids, hours) {
    await client.from('monitors').update({ interval_hours: hours }).in('id', ids).throwOnError();
  },
  async remove(id) {
    await client.from('monitors').delete().eq('id', id).throwOnError();
  },
  async check(id) {
    const { data, error } = await client.functions.invoke<{ result: CheckResult }>('check-monitors', { body: { monitor_id: id } });
    if (error) throw error;
    return data?.result ?? 'failed';
  },
  refresh,
});

/** Qué contarle a la persona cuando la base no acepta un cambio. */
export function manageProblem(error: unknown, online = navigator.onLine): Key {
  const { message } = (error ?? {}) as { message?: unknown };
  if (message === 'PLAN_LIMIT_REACHED') return 'errors.PLAN_LIMIT_REACHED';
  if (message === 'PLAN_INTERVAL_NOT_ALLOWED') return 'errors.PLAN_INTERVAL_NOT_ALLOWED';
  const problem = problemOf(error, online);
  return problem === 'expired' ? 'errors.UNAUTHORIZED' : problem === 'offline' ? 'auth.offline' : 'common.error';
}
