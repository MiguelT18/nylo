import { createClient } from '@supabase/supabase-js';
import { databaseFor } from './database.ts';
import { createHandler } from './handler.ts';

const env = (name: string) => Deno.env.get(name) || undefined;
const number = (name: string, fallback: number) => Number(env(name)) || fallback;

const supabaseUrl = env('SUPABASE_URL') ?? '';
const cronSecret = env('CRON_SECRET');
const client = createClient(supabaseUrl, env('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
});

const edge = globalThis as { EdgeRuntime?: { waitUntil(work: Promise<unknown>): void } };

/** Si el servidor no deja consultar el DNS, queda el control del nombre. */
async function resolve(host: string): Promise<string[]> {
  const answers = await Promise.allSettled((['A', 'AAAA'] as const).map((type) => Deno.resolveDns(host, type)));
  return answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []));
}

const handler = createHandler({
  engine: {
    database: databaseFor(client),
    network: { fetch, resolve, timeoutMs: number('FETCH_TIMEOUT_MS', 15_000) },
    channels: {
      fetch,
      resendKey: env('RESEND_API_KEY'),
      emailFrom: env('ALERT_EMAIL_FROM'),
      telegramToken: env('TELEGRAM_BOT_TOKEN'),
      pauseMs: 1000,
    },
    panelUrl: env('DASHBOARD_URL'),
    pauseMs: 1000,
    // Fuera de Supabase no existe: el proceso sigue vivo y basta con no esperar.
    later: (work) => edge.EdgeRuntime?.waitUntil(work),
    log: (entry) => console.log(JSON.stringify(entry)),
  },
  async userId(token) {
    const { data } = await client.auth.getUser(token);
    return data.user?.id ?? null;
  },
  cronSecret,
  batchSize: number('REVIEW_BATCH_SIZE', 5),
  next: () =>
    fetch(`${supabaseUrl}/functions/v1/check-monitors`, { method: 'POST', headers: { 'x-cron-secret': cronSecret ?? '' } }),
});

Deno.serve(handler);
