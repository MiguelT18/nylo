import type { Message } from './message.ts';

export interface Channels {
  fetch: typeof fetch;
  resendKey: string | undefined;
  emailFrom: string | undefined;
  telegramToken: string | undefined;
  /** Espera entre intentos. */
  pauseMs: number;
}

/** `SENT`, o por qué no salió. Nunca lleva la dirección: la de Telegram contiene el token. */
export type Delivery = string;

const ATTEMPTS = 3;

/** Solo insiste ante lo pasajero: la red, un límite de ritmo o un fallo del proveedor. */
async function post(url: string, headers: Record<string, string>, body: unknown, { fetch, pauseMs }: Channels): Promise<Delivery> {
  let problem = 'NETWORK';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      // oxlint-disable-next-line no-await-in-loop
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      // oxlint-disable-next-line no-await-in-loop
      await response.body?.cancel();
      if (response.ok) return 'SENT';
      problem = `HTTP_${response.status}`;
      if (response.status !== 429 && response.status < 500) return problem;
    } catch {
      problem = 'NETWORK';
    }
    if (attempt < ATTEMPTS) {
      // oxlint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, pauseMs * attempt));
    }
  }
  return problem;
}

/** Con la misma `key`, Resend no manda dos veces el mismo correo aunque se reintente. */
export async function sendEmail(to: string, { subject, text, html }: Message, key: string, channels: Channels): Promise<Delivery> {
  const { resendKey, emailFrom } = channels;
  if (!resendKey || !emailFrom) return 'NOT_CONFIGURED';
  return post(
    'https://api.resend.com/emails',
    { authorization: `Bearer ${resendKey}`, 'idempotency-key': key },
    { from: emailFrom, to: [to], subject, text, html },
    channels,
  );
}

/** Texto sin formato: el nombre de un producto no puede colar marcas. */
export async function sendTelegram(chatId: string, { subject, text }: Message, channels: Channels): Promise<Delivery> {
  const { telegramToken } = channels;
  if (!telegramToken) return 'NOT_CONFIGURED';
  return post(
    `https://api.telegram.org/bot${telegramToken}/sendMessage`,
    {},
    { chat_id: chatId, text: `${subject}\n\n${text}` },
    channels,
  );
}
