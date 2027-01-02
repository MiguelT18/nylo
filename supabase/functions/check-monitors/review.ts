import { type AlertRule, evaluateAlert, getPlanLimits, readValue } from '../../../packages/shared/src/index.ts';
import { buildMessage } from '../_shared/alerts/message.ts';
import { type Channels, sendEmail, sendTelegram } from '../_shared/alerts/send.ts';
import { fetchPage, type Network, ReadError, type Robots } from '../_shared/store/fetch-page.ts';
import { type Page, parsePage } from '../_shared/store/read-page.ts';
import type { Claimed, Database } from './database.ts';

export interface Engine {
  database: Database;
  network: Network;
  channels: Channels;
  panelUrl: string | undefined;
  /** Entre dos páginas de la misma tienda. */
  pauseMs: number;
  /** Lo que puede acabar después de responder: los avisos. */
  later(work: Promise<unknown>): void;
  log(entry: Record<string, unknown>): void;
}

/** `blocked`: la tienda no deja que los robots lean esa página. */
export type Outcome = 'ok' | 'failed' | 'blocked' | 'wait' | 'paused';

/** Lo ya pedido en un lote, para no pedirlo dos veces. */
class Visited {
  readonly pages = new Map<string, Promise<Page>>();
  readonly robots: Robots = new Map();
}

/** Quien vigila el precio y el stock de un producto solo abre su página una vez. */
function openPage(url: string, { pages, robots }: Visited, { network }: Engine): Promise<Page> {
  const open = pages.get(url) ?? fetchPage(url, network, robots).then(parsePage);
  pages.set(url, open);
  return open;
}

/** Otra moneda es otro precio: la tienda pudo cambiar de país, y 20 $ no son una bajada desde 25 €. */
function changedCurrency(rule: AlertRule, previous: string, next: string): boolean {
  const before = readValue(rule, previous);
  const after = readValue(rule, next);
  return (
    before.kind === 'price' && after.kind === 'price' && !!before.currency && !!after.currency && before.currency !== after.currency
  );
}

async function read(monitor: Claimed, visited: Visited, engine: Engine): Promise<string> {
  if (monitor.is_shopify) throw new ReadError('SHOPIFY_NOT_ALLOWED', true);
  if (!monitor.css_selector) throw new ReadError('SELECTOR_NOT_ALLOWED', true);
  const value = (await openPage(monitor.url, visited, engine))(monitor.css_selector);
  // «No lo sé» no es un valor nuevo (DEC-039): se conserva el último bueno.
  if (readValue(monitor.alert_rule, value).kind === 'unknown') throw new ReadError('VALUE_NOT_CLEAR');
  if (changedCurrency(monitor.alert_rule, monitor.last_value, value)) throw new ReadError('CURRENCY_CHANGED');
  return value;
}

/** Avisa a su dueño. Un envío que falla se anota y no deshace nada. */
async function notify(monitor: Claimed, next: string | null, blocked: boolean, { database, channels, panelUrl, log }: Engine): Promise<void> {
  const entry = { event: 'alert', monitor_id: monitor.id, user_id: monitor.user_id };
  try {
    const person = await database.recipient(monitor.user_id);
    if (!person) return;
    const message = buildMessage(
      {
        title: monitor.title,
        url: monitor.url,
        rule: monitor.alert_rule,
        previous: monitor.last_value,
        next,
        blocked,
        at: new Date(monitor.attempted_at),
        panelUrl: panelUrl ? `${panelUrl.replace(/\/+$/, '')}/monitors/${monitor.id}` : null,
      },
      person.language === 'en' ? 'en' : 'es',
    );
    const telegram =
      getPlanLimits(person.plan_tier).telegram && person.telegram_chat_id
        ? sendTelegram(person.telegram_chat_id, message, channels)
        : null;
    const [email, chat] = await Promise.all([
      sendEmail(person.email, message, `${monitor.id}/${monitor.attempted_at}`, channels),
      telegram,
    ]);
    log({ ...entry, email, ...(chat && { telegram: chat }) });
  } catch {
    log({ ...entry, error_code: 'ALERT_FAILED' });
  }
}

/** Revisa un monitor ya reservado. No lanza por un fallo de la tienda: lo anota. */
export async function review(monitor: Claimed, engine: Engine, { manual = false, visited = new Visited() } = {}): Promise<Outcome> {
  const { database, later, log } = engine;
  const started = Date.now();
  const finish = (outcome: Outcome | 'stale', error_code?: string) =>
    log({
      event: 'check',
      monitor_id: monitor.id,
      user_id: monitor.user_id,
      duration_ms: Date.now() - started,
      outcome,
      ...(error_code && { error_code }),
    });

  let value: string;
  try {
    value = await read(monitor, visited, engine);
  } catch (error) {
    const { code, final } = error instanceof ReadError ? error : new ReadError('UNEXPECTED');
    const blocked = code === 'ROBOTS_NOT_ALLOWED';
    const gaveUp = await database.saveFailure(monitor, final, manual);
    if (gaveUp) later(notify(monitor, null, blocked, engine));
    finish(gaveUp === null ? 'stale' : 'failed', code);
    return gaveUp === null ? 'wait' : blocked ? 'blocked' : 'failed';
  }

  const alert = evaluateAlert({ rule: monitor.alert_rule, previousValue: monitor.last_value, nextValue: value });
  const status = await database.saveReading(monitor, alert.changed ? value : null);
  // Alguien lo borró, lo pausó o eligió otro dato mientras se leía.
  if (status === null) {
    finish('stale');
    return 'wait';
  }
  // Se avisa con el valor ya guardado: un envío fallido no repite el aviso para siempre.
  if (alert.notify) later(notify(monitor, value, false, engine));
  const outcome = status === 'PAUSED' ? 'paused' : 'ok';
  finish(outcome, alert.error ?? undefined);
  return outcome;
}

/** Revisa los que tocan. Tiendas distintas a la vez; cada tienda, de una en una y sin prisa. */
export async function reviewDue(limit: number, engine: Engine): Promise<number> {
  const due = await engine.database.claimDue(limit);
  const stores = Map.groupBy(due, ({ url }) => URL.parse(url)?.hostname ?? '');
  const visited = new Visited();

  await Promise.all(
    [...stores.values()].map(async (monitors) => {
      let previousUrl: string | undefined;
      for (const monitor of monitors) {
        if (previousUrl !== undefined && !visited.pages.has(monitor.url)) {
          // oxlint-disable-next-line no-await-in-loop
          await new Promise((resolve) => setTimeout(resolve, engine.pauseMs));
        }
        previousUrl = monitor.url;
        try {
          // oxlint-disable-next-line no-await-in-loop
          await review(monitor, engine, { visited });
        } catch {
          // Un fallo de la base con uno no detiene a los demás.
          engine.log({ event: 'check', monitor_id: monitor.id, user_id: monitor.user_id, error_code: 'NOT_SAVED' });
        }
      }
    }),
  );
  return due.length;
}
