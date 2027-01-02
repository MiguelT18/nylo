import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { leftOnPurpose, noteSignOut, rememberPage, takePage } from '../src/lib/auth.ts';
import { start } from '../src/lib/start.ts';

const stored = new Map<string, string>();
const replaceState = vi.fn<(state: unknown, title: string, path: string) => void>();

beforeEach(() => {
  stored.clear();
  replaceState.mockClear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  vi.stubGlobal('history', { state: null, replaceState });
});
afterEach(() => vi.unstubAllGlobals());

const session = { access_token: 'x' };
const exchange = vi.fn<(code: string) => Promise<unknown>>();
const clientWith = (result: object | null) => {
  exchange.mockReset().mockResolvedValue({ data: { session: result } });
  return {
    auth: { exchangeCodeForSession: exchange, getSession: async () => ({ data: { session: result } }) },
  } as unknown as SupabaseClient;
};
const callback = new URL('https://panel.test/auth/callback?code=abc');
const sent = () => stored.set('nylo-pending-link', JSON.stringify({ email: 'ana@ejemplo.test', sentAt: Date.now() }));

it('el enlace del correo entra y vuelve a la página donde se pidió', async () => {
  sent();
  await rememberPage('/monitors/7');
  expect(await start(clientWith(session), callback, true)).toMatchObject({ session, problem: null, pending: null });
  expect(replaceState).toHaveBeenCalledWith(null, '', '/monitors/7');
  expect([...stored.keys()]).toEqual([]);
});

it('un enlace usado pide otro, sin volver a escribir el correo', async () => {
  sent();
  expect(await start(clientWith(null), callback, true)).toEqual({
    session: null,
    problem: 'badLink',
    pending: null,
    email: 'ana@ejemplo.test',
  });
  // El código no queda en la barra ni en el historial.
  expect(replaceState).toHaveBeenCalledWith(null, '', '/');
});

it('sin conexión no gasta el código del enlace', async () => {
  const client = clientWith(session);
  expect((await start(client, callback, false)).problem).toBe('offline');
  expect(exchange).not.toHaveBeenCalled();
  expect(replaceState).not.toHaveBeenCalled();
});

it('si ya se envió un enlace, al volver a abrir el panel se recuerda', async () => {
  sent();
  const entry = await start(clientWith(null), new URL('https://panel.test/'), true);
  expect(entry).toMatchObject({ session: null, problem: null, pending: { email: 'ana@ejemplo.test' } });
});

it('solo vuelve a páginas propias', async () => {
  await rememberPage('https://otro.test/');
  expect(await takePage((path) => path === '/products')).toBe('/');
  await rememberPage('/products');
  expect(await takePage((path) => path === '/products')).toBe('/products');
  expect(await takePage(() => true)).toBe('/');
});

it('distingue salir a propósito de una sesión caducada', async () => {
  expect(await leftOnPurpose()).toBe(false);
  await noteSignOut(1_000);
  expect(await leftOnPurpose(2_000)).toBe(true);
  expect(await leftOnPurpose(60_000)).toBe(false);
});
