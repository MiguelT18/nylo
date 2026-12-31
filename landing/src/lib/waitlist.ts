// Las mismas reglas que la migración 0004: el servidor es quien decide.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const E164 = /^\+[1-9]\d{6,14}$/;

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

/** Une prefijo y número en formato E.164, o `null` si no forman un teléfono. */
export function toE164(dial: string, raw: string): string | null {
  const text = raw.replace(/[\s().-]/g, '');
  if (!/^\+?\d+$/.test(text)) return null;
  // Con «+» la persona ya escribió el prefijo. El 0 inicial es de marcado
  // nacional y no se usa desde fuera, salvo en Italia.
  const local = dial === '39' ? text : text.replace(/^0+/, '');
  const phone = text.startsWith('+') ? text : `+${dial}${local}`;
  return local.length >= 6 && E164.test(phone) ? phone : null;
}

export interface Backend {
  url: string;
  key: string;
}

async function rpc({ url, key }: Backend, name: string, body: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
}

export const joinWaitlist = (backend: Backend, email: string, language: string, token: string) =>
  rpc(backend, 'join_waitlist', { p_email: email, p_language: language, p_token: token });

export const addWaitlistPhone = (backend: Backend, token: string, phone: string) =>
  rpc(backend, 'add_waitlist_phone', { p_token: token, p_phone: phone, p_consent: true });
