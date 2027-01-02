import { formatMoney } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { formatMove, timeAgo, timeUntil } from '../src/lib/format.ts';
import { loadHistory, loadMonitor } from '../src/lib/monitors.ts';
import { problemOf } from '../src/lib/problem.ts';
import { parseRoute } from '../src/lib/route.ts';

it.each([
  ['1299.50', '€', '1\u202F299,50\u00A0€', '€1,299.50'],
  ['6850', 'SEK', '6\u202F850\u00A0SEK', '6,850\u00A0SEK'],
  ['12', null, '12', '12'],
])('formatMoney(%s, %s)', (amount, currency, es, en) => {
  expect(formatMoney(amount, currency, 'es')).toBe(es);
  expect(formatMoney(amount, currency, 'en')).toBe(en);
});

describe('formatMove', () => {
  it('dice el cambio sin signo y calla si no llega al 1 %', () => {
    expect(formatMove('114.00', '89.90', 'es')).toBe('21\u00A0%');
    expect(formatMove('1299.00', '1349.00', 'en')).toBe('4%');
    expect(formatMove('100.00', '100.50', 'es')).toBeNull();
    expect(formatMove('0.00', '5.00', 'es')).toBeNull();
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-12-31T12:00:00Z');
  it.each([
    ['2026-12-31T11:55:30Z', 'hace 4 min', '4m ago'],
    ['2026-12-31T09:30:00Z', 'hace 2 h', '2h ago'],
    ['2026-12-28T11:00:00Z', 'hace 3 días', '3 days ago'],
    ['2026-12-30T11:00:00Z', 'ayer', 'yesterday'],
  ])('%s', (iso, es, en) => {
    expect(timeAgo(iso, now, 'es')).toBe(es);
    expect(timeAgo(iso, now, 'en')).toBe(en);
  });

  it('hace un momento, o con el reloj del equipo atrasado, es «ahora»', () => {
    expect(timeAgo('2026-12-31T11:59:40Z', now, 'es')).toBe('ahora');
    expect(timeAgo('2026-12-31T13:00:00Z', now, 'en')).toBe('now');
  });
});

it.each([
  [{ code: 'PGRST301' }, true, 'expired'],
  [{ code: 'PGRST303' }, true, 'expired'],
  [{ code: '42501' }, true, 'failed'],
  [{ code: '' }, false, 'offline'],
  [undefined, true, 'failed'],
])('problemOf(%j, %s) → %s', (error, online, problem) => {
  expect(problemOf(error, online)).toBe(problem);
});

it.each([
  ['/', { page: 'monitors' }],
  ['/monitors/abc/', { page: 'monitor', id: 'abc' }],
  ['/auth/callback', { page: 'callback' }],
  ['/monitors', { page: 'notFound' }],
  ['/otra/cosa', { page: 'notFound' }],
])('parseRoute(%s)', (path, route) => {
  expect(parseRoute(path)).toEqual(route);
});

it('timeUntil dice cuándo y, si ya tocaba, «ahora»', () => {
  const now = Date.parse('2026-12-31T12:00:00Z');
  expect(timeUntil('2026-12-31T12:42:30Z', now, 'es')).toBe('dentro de 42 min');
  expect(timeUntil('2026-12-31T11:00:00Z', now, 'es')).toBe('ahora');
});

describe('lectura por páginas', () => {
  const rows = Array.from({ length: 2300 }, (_, index) => ({ id: String(index) }));
  const range = vi.fn<(from: number, to: number) => object>((from, to) => ({
    throwOnError: async () => ({ data: rows.slice(from, to + 1) }),
  }));
  const query = { select: () => query, eq: () => query, order: () => query, range };
  const from = vi.fn<() => typeof query>(() => query);
  const rpc = vi.fn<(name: string, args: object) => typeof query>(() => query);
  const client = { from, rpc } as unknown as SupabaseClient;

  it('trae el historial entero aunque pase de lo que da la API de una vez', async () => {
    expect(await loadHistory(client, { monitorId: '1' })).toHaveLength(2300);
    expect(rpc).toHaveBeenLastCalledWith('monitor_history', { p_monitor_id: '1', p_days: null });
    expect(range.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('una dirección que no es un identificador no llega a la base', async () => {
    from.mockClear();
    expect(await loadMonitor(client, 'x')).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});
