import type { Finished, PendingLink } from '@nylo/session';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { finishSignIn, forgetPendingLink, readPendingLink, restoreSession, takePage } from './auth.ts';
import { parseRoute } from './route.ts';
import { SESSION_KEY } from './storage.ts';

export interface Entry {
  session: Session | null;
  /** Por qué no hay sesión, si se esperaba una. */
  problem: 'expired' | 'offline' | 'badLink' | 'googleFailed' | null;
  /** El enlace enviado que aún sirve. */
  pending: PendingLink | null;
  /** El correo con el que se intentó, para no escribirlo otra vez. */
  email?: string;
}

/** Con qué se abre el panel: la sesión guardada, la del enlace del correo o ninguna. */
export async function start(client: SupabaseClient, address: URL, online: boolean): Promise<Entry> {
  const pending = await readPendingLink();
  if (parseRoute(address.pathname).page !== 'callback') {
    const { session, problem } = await restoreSession(client, SESSION_KEY);
    return { session, problem, pending: session ? null : pending };
  }
  // Sin conexión no se gasta el código: al recargar se intenta de nuevo.
  if (!online) return { session: null, problem: 'offline', pending: null };
  const result = await finishSignIn(client, address).catch((): Finished => 'badLink');
  // El código ya no sirve: fuera de la barra y del historial.
  const path = result === 'entered' ? await takePage((one) => ['products', 'monitor'].includes(parseRoute(one).page)) : '/';
  history.replaceState(history.state, '', path);
  if (result === 'entered') return { session: (await client.auth.getSession()).data.session, problem: null, pending: null };
  await forgetPendingLink();
  return { session: null, problem: result, pending: null, email: pending?.email ?? '' };
}

let started: Promise<Entry> | null = null;

/** Una sola vez, también con el doble efecto de StrictMode: el código del enlace se gasta al usarlo. */
export const startOnce = (client: SupabaseClient) =>
  (started ??= start(client, new URL(location.href), navigator.onLine));
