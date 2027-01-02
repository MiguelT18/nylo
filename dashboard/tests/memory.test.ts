import { expect, it } from 'vitest';
import { type Loaded, Memory } from '../src/lib/memory.ts';
import type { HistoryEntry, Monitor } from '../src/lib/monitors.ts';

const monitor = (id: string, title = id): Monitor => ({
  id,
  url: 'https://tienda-ejemplo.test/p',
  title,
  alertRule: 'ANY',
  lastValue: '10,00 €',
  lastCheckedAt: null,
  intervalHours: 24,
  status: 'ACTIVE',
  retryAt: null,
  photo: null,
});
const entry = (id: string, monitorId: string): HistoryEntry => ({
  id,
  monitorId,
  value: '10,00 €',
  recordedAt: '2027-01-01T00:00:00Z',
  carried: false,
});
const loaded = (monitors: Monitor[], history: HistoryEntry[]): Loaded => ({
  account: { plan: 'PRO', language: 'es' } as Loaded['account'],
  monitors,
  history,
  now: 0,
});

const withList = () => {
  const memory = new Memory();
  memory.set(null, loaded([monitor('a'), monitor('b')], [entry('1', 'a'), entry('2', 'b')]));
  return memory;
};

it('sin nada cargado, no hay nada que adelantar', () => {
  expect(new Memory().get(null)).toBeNull();
  expect(new Memory().get('a')).toBeNull();
  expect(withList().get('otro')).toBeNull();
});

it('abre un producto con lo que sabía la lista, marcado como parcial', () => {
  expect(withList().get('b')).toMatchObject({ partial: true, monitors: [{ id: 'b' }], history: [{ id: '2' }] });
});

it('lo leído en el detalle llega a la lista y deja de ser parcial', () => {
  const memory = withList();
  memory.set('a', loaded([monitor('a', 'Nuevo nombre')], [entry('1', 'a')]));
  expect(memory.get(null)?.monitors.map(({ title }) => title)).toEqual(['Nuevo nombre', 'b']);
  expect(memory.get('a')?.partial).toBeUndefined();
});

it('un producto eliminado no vuelve a verse', () => {
  const memory = withList();
  memory.set('a', loaded([monitor('a')], []));
  memory.forget('a');
  expect(memory.get('a')).toBeNull();
  expect(memory.get(null)?.monitors.map(({ id }) => id)).toEqual(['b']);
});
