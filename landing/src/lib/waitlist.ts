// Las mismas reglas que la migración 0004: el servidor es quien decide.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export interface Backend {
  url: string;
  key: string;
}

/** El servidor ya recibió demasiadas altas desde esta conexión. */
export class TooManyError extends Error {}

async function rpc({ url, key }: Backend, name: string, body: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 429) throw new TooManyError(name);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
}

export const joinWaitlist = (backend: Backend, email: string, language: string, token: string) =>
  rpc(backend, 'join_waitlist', { p_email: email, p_language: language, p_token: token });

export const addWaitlistPhone = (backend: Backend, token: string, phone: string) =>
  rpc(backend, 'add_waitlist_phone', { p_token: token, p_phone: phone, p_consent: true });
