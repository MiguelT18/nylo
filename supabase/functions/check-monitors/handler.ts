import { type Engine, type Outcome, review, reviewDue } from './review.ts';

export interface Service {
  engine: Engine;
  /** Quién es el dueño de una sesión; `null` si no vale. */
  userId(token: string): Promise<string | null>;
  cronSecret: string | undefined;
  batchSize: number;
  /** Pide otro lote a esta misma función. */
  next(): Promise<unknown>;
}

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

// Se puede llamar desde cualquier web porque no usa cookies: sin la sesión no hace nada.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST',
};

const answer = (status: number, body: { result: Outcome } | { error: string } | { accepted: true }) =>
  Response.json(body, { status, headers: CORS });

const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/** Compara sin que el tiempo de respuesta delate cuánto se acertó. */
async function isSame(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return a.reduce((different, byte, index) => different | (byte ^ (b[index] ?? 0)), 0) === 0;
}

/**
 * Un lote y, si salió lleno, otro: cada llamada tiene 2 s de CPU, y así no hay
 * límite de monitores por hora. El siguiente empieza al acabar este, para no
 * abrir la misma tienda desde dos lotes a la vez.
 */
async function runBatch({ engine, batchSize, next }: Service): Promise<void> {
  try {
    const started = Date.now();
    const checked = await reviewDue(batchSize, engine);
    engine.log({ event: 'batch', checked, duration_ms: Date.now() - started });
    if (checked < batchSize) return;
    // El lote siguiente puede empezar por la tienda en la que acabó este.
    await new Promise((resolve) => setTimeout(resolve, engine.pauseMs));
    await next();
  } catch {
    engine.log({ event: 'batch', error_code: 'BATCH_FAILED' });
  }
}

export const createHandler = (service: Service) => async (request: Request): Promise<Response> => {
  const { engine, cronSecret, userId } = service;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return answer(405, { error: 'METHOD_NOT_ALLOWED' });

  const secret = request.headers.get('x-cron-secret');
  if (secret !== null) {
    if (!cronSecret || !(await isSame(secret, cronSecret))) return answer(401, { error: 'UNAUTHORIZED' });
    engine.later(runBatch(service));
    return answer(202, { accepted: true });
  }

  const token = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  const user = token ? await userId(token) : null;
  if (!user) return answer(401, { error: 'UNAUTHORIZED' });

  const body = (await request.json().catch(() => null)) as { monitor_id?: unknown } | null;
  const id = body?.monitor_id;
  if (typeof id !== 'string' || !UUID.test(id)) return answer(400, { error: 'BAD_REQUEST' });

  try {
    const monitor = await engine.database.claimOne(id, user);
    if (monitor === null) return answer(404, { error: 'MONITOR_NOT_FOUND' });
    return answer(200, { result: monitor === 'wait' ? 'wait' : await review(monitor, engine, { manual: true }) });
  } catch {
    engine.log({ event: 'check', monitor_id: id, user_id: user, error_code: 'NOT_SAVED' });
    return answer(500, { error: 'INTERNAL' });
  }
};
