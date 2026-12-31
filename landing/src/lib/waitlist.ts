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

/** El correo ya estaba en la lista. */
export class AlreadyError extends Error {}

async function rpc({ url, key }: Backend, name: string, body: Record<string, unknown>): Promise<Response> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 429) throw new TooManyError(name);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response;
}

export async function joinWaitlist(backend: Backend, email: string, language: string, token: string) {
  const response = await rpc(backend, 'join_waitlist', { p_email: email, p_language: language, p_token: token });
  // La base contesta false si el correo ya estaba; una sin actualizar no contesta nada.
  if ((await response.text()) === 'false') throw new AlreadyError(email);
}

export const addWaitlistPhone = (backend: Backend, token: string, phone: string) =>
  rpc(backend, 'add_waitlist_phone', { p_token: token, p_phone: phone, p_consent: true });
