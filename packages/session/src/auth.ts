import type { Locale } from '@nylo/shared';
import type { Session, SupabaseClient } from '@supabase/supabase-js';

/** Claves que deben existir en los diccionarios de cada aplicación. */
export type AuthError = 'auth.emailRequired' | 'auth.emailInvalid' | 'auth.tooMany' | 'common.error';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const PENDING = 'nylo-pending-link';
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** Supabase no envía otro correo a la misma dirección antes de un minuto. */
const RESEND_AFTER_MS = 60_000;
/** Lo que dura el enlace: `otp_expiry` en supabase/config.jsonc. */
const LINK_LIFETIME_MS = 3_600_000;
/** El cliente reintenta unos 30 s sin conexión; es demasiado para un popup. */
const RESTORE_TIMEOUT_MS = 8_000;

/** El enlace enviado: el popup se cierra al ir al correo y al volver debe recordarlo. */
export interface PendingLink {
  email: string;
  sentAt: number;
}

export function checkEmail(raw: string): { email: string } | { error: AuthError } {
  const email = raw.trim();
  if (!email) return { error: 'auth.emailRequired' };
  return email.length <= 254 && EMAIL.test(email) ? { email } : { error: 'auth.emailInvalid' };
}

export function secondsToResend(sentAt: number, now: number): number {
  // Si el reloj del equipo se atrasa, la espera nunca pasa de un minuto.
  const elapsed = Math.max(0, now - sentAt);
  return Math.max(0, Math.ceil((RESEND_AFTER_MS - elapsed) / 1000));
}

const ERRORS: Record<string, AuthError> = {
  over_email_send_rate_limit: 'auth.tooMany',
  over_request_rate_limit: 'auth.tooMany',
  email_address_invalid: 'auth.emailInvalid',
  validation_failed: 'auth.emailInvalid',
};

export interface Restored {
  session: Session | null;
  /** Había sesión y ya no: el servidor la rechazó o no se pudo comprobar. */
  problem: 'expired' | 'offline' | null;
}

/** `callbackPath` es la página propia a la que vuelve el enlace del correo. */
export function createAuth(storage: KeyValueStorage, callbackPath: string) {
  /** Envía el enlace y lo deja anotado. Devuelve la clave del error, si lo hay. */
  async function sendMagicLink(client: SupabaseClient, email: string, language: Locale): Promise<AuthError | null> {
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: new URL(callbackPath, location.href).href, data: { language } },
    });
    if (error) return ERRORS[error.code ?? ''] ?? 'common.error';
    await storage.setItem(PENDING, JSON.stringify({ email, sentAt: Date.now() } satisfies PendingLink));
    return null;
  }

  async function readPendingLink(): Promise<PendingLink | null> {
    const text = await storage.getItem(PENDING);
    if (!text) return null;
    const pending = JSON.parse(text) as PendingLink;
    return Date.now() - pending.sentAt < LINK_LIFETIME_MS ? pending : null;
  }

  const forgetPendingLink = () => storage.removeItem(PENDING);

  /** Recupera la sesión guardada en `key` y la refresca si hace falta. */
  async function restoreSession(client: SupabaseClient, key: string): Promise<Restored> {
    const stored = await storage.getItem(key);
    const timeout = new Promise<null>((resolve) => {
      setTimeout(resolve, RESTORE_TIMEOUT_MS, null);
    });
    const session = await Promise.race([client.auth.getSession().then(({ data }) => data.session), timeout]);
    if (session || !stored) return { session, problem: null };
    // Sin conexión, la sesión sigue guardada; si caducó, el cliente la borra.
    return { session, problem: (await storage.getItem(key)) ? 'offline' : 'expired' };
  }

  /** Canjea el código del enlace. Un enlace usado no molesta a quien ya tiene sesión. */
  async function finishSignIn(client: SupabaseClient, address: URL): Promise<boolean> {
    const code = address.searchParams.get('code');
    const result = code ? await client.auth.exchangeCodeForSession(code) : null;
    const session = result?.data.session ?? (await client.auth.getSession()).data.session;
    if (session) await forgetPendingLink();
    return session !== null;
  }

  return { sendMagicLink, readPendingLink, forgetPendingLink, restoreSession, finishSignIn };
}
