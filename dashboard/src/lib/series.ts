import { type AlertRule, getPlanLimits, type Reading, readValue } from '@nylo/shared';
import type { HistoryEntry, Monitor } from './monitors.ts';

export type Known = Exclude<Reading, { kind: 'unknown' }>;

/** Lo que valía un producto entre dos momentos, en milisegundos. */
export interface Segment {
  from: number;
  to: number;
  reading: Reading;
}

export interface Change {
  at: number;
  before: Known;
  after: Known;
}

const DAY = 86_400_000;
const LINE_DAYS = 40;
const RECENT = 7 * DAY;

/** Los días que dibuja la línea: 40, o menos si el plan no los deja ver. */
export const lineDays = (plan: string) => Math.min(LINE_DAYS, getPlanLimits(plan).historyDays ?? LINE_DAYS);

export const lineStart = (plan: string, now: number) => now - lineDays(plan) * DAY;

const readings = (rule: AlertRule, history: HistoryEntry[]) =>
  history
    .map(({ value, recordedAt }) => ({ at: Date.parse(recordedAt), reading: readValue(rule, value) }))
    .toSorted((a, b) => a.at - b.at);

/** Cada valor dura hasta el siguiente; el último, hasta `until`. */
export function timeline(rule: AlertRule, history: HistoryEntry[], since: number, until: number): Segment[] {
  return readings(rule, history)
    .map(({ at, reading }, index, all) => ({
      from: Math.max(at, since),
      to: Math.min(all[index + 1]?.at ?? Infinity, Math.max(at, until)),
      reading,
    }))
    .filter(({ to }) => to >= since);
}

const same = (a: Known, b: Known) =>
  a.kind === 'price'
    ? b.kind === 'price' && Number(a.amount) === Number(b.amount) && a.currency === b.currency
    : b.kind === 'stock' && a.state === b.state;

/** Del más antiguo al más reciente. Un «no lo sé» no es un cambio: se compara con el último valor conocido. */
export function changesOf(rule: AlertRule, history: HistoryEntry[]): Change[] {
  const changes: Change[] = [];
  let before: Known | null = null;
  for (const { at, reading } of readings(rule, history)) {
    if (reading.kind === 'unknown') continue;
    if (before && !same(before, reading)) changes.push({ at, before, after: reading });
    before = reading;
  }
  return changes;
}

/** Hacia dónde se movió un precio; `null` si no son dos precios de la misma moneda. */
export function direction(before: Known, after: Reading): 'up' | 'down' | null {
  if (before.kind !== 'price' || after.kind !== 'price' || before.currency !== after.currency) return null;
  return Number(after.amount) < Number(before.amount) ? 'down' : 'up';
}

export type Group = 'failing' | 'changed' | 'rest';

export interface Summary {
  group: Group;
  current: Reading;
  /** Lo que valía antes del último cambio o, si hoy no se sabe, lo último que se supo. */
  before: Known | null;
  changedAt: number;
}

export function summarize(monitor: Monitor, history: HistoryEntry[], now: number): Summary {
  const current = readValue(monitor.alertRule, monitor.lastValue);
  const change = changesOf(monitor.alertRule, history).at(-1);
  const known = readings(monitor.alertRule, history).findLast(({ reading }) => reading.kind !== 'unknown')?.reading;
  const lastKnown = known && known.kind !== 'unknown' ? known : null;
  const recent = change !== undefined && now - change.at <= RECENT;
  return {
    group:
      monitor.status === 'ERROR'
        ? 'failing'
        : monitor.status === 'ACTIVE' && current.kind !== 'unknown' && recent
          ? 'changed'
          : 'rest',
    current,
    before: current.kind === 'unknown' ? lastKnown : (change?.before ?? null),
    changedAt: change?.at ?? 0,
  };
}

export interface Row extends Summary {
  monitor: Monitor;
  history: HistoryEntry[];
}

/** Arriba, lo que pide algo a la persona; en cada grupo, lo más urgente o reciente primero. */
export function groupRows(monitors: Monitor[], history: HistoryEntry[], now: number): Record<Group, Row[]> {
  const byMonitor = Map.groupBy(history, ({ monitorId }) => monitorId);
  const rows = monitors.map((monitor): Row => {
    const own = byMonitor.get(monitor.id) ?? [];
    return { monitor, history: own, ...summarize(monitor, own, now) };
  });
  const of = (group: Group) => rows.filter((row) => row.group === group);
  return {
    // Primero los que ya no se reintentan solos.
    failing: of('failing').toSorted((a, b) => Number(a.monitor.retryAt !== null) - Number(b.monitor.retryAt !== null)),
    changed: of('changed').toSorted((a, b) => b.changedAt - a.changedAt),
    rest: of('rest').toSorted((a, b) => Number(a.monitor.status === 'PAUSED') - Number(b.monitor.status === 'PAUSED')),
  };
}
