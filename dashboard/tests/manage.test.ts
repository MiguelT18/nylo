import { describe, expect, it } from 'vitest';
import { manageProblem, patchOf } from '../src/lib/manage.ts';
import type { Monitor } from '../src/lib/monitors.ts';
import { parseRoute } from '../src/lib/route.ts';

const monitor: Monitor = {
  id: '1',
  url: 'https://tienda.test/p/1',
  title: 'Ejemplo: teclado',
  alertRule: 'PRICE_DROP',
  lastValue: '19,99 €',
  lastCheckedAt: null,
  intervalHours: 24,
  status: 'ERROR',
  retryAt: null,
};

describe('patchOf', () => {
  it('guardar sin tocar nada no envía nada: un producto con error sigue con error', () => {
    expect(patchOf(monitor, { title: 'Ejemplo: teclado', intervalHours: 24 })).toEqual({});
  });

  it('envía solo lo que cambia y nunca un nombre vacío', () => {
    expect(patchOf(monitor, { title: '', intervalHours: 6, status: 'PAUSED' })).toEqual({
      intervalHours: 6,
      status: 'PAUSED',
    });
  });
});

describe('manageProblem', () => {
  it.each([
    [{ message: 'PLAN_LIMIT_REACHED' }, true, 'errors.PLAN_LIMIT_REACHED'],
    [{ message: 'PLAN_INTERVAL_NOT_ALLOWED' }, true, 'errors.PLAN_INTERVAL_NOT_ALLOWED'],
    [{ code: 'PGRST301' }, true, 'errors.UNAUTHORIZED'],
    [new TypeError('fetch failed'), false, 'auth.offline'],
    [{ code: 'PGRST116' }, true, 'common.error'],
  ])('%o con conexión %s → %s', (error, online, key) => {
    expect(manageProblem(error, online)).toBe(key);
  });
});

it('la dirección de «Tus productos»', () => {
  expect(parseRoute('/products/')).toEqual({ page: 'products' });
});
