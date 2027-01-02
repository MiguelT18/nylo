import type { Locale } from '@nylo/shared';
import { describe, expect, it } from 'vitest';
import { translator } from '../src/i18n/index.ts';
import { csvName, historyCsv } from '../src/lib/csv.ts';
import type { HistoryEntry, Monitor } from '../src/lib/monitors.ts';
import { changesOf, groupRows, lineDays, summarize, timeline } from '../src/lib/series.ts';

const entries = (...values: string[]): HistoryEntry[] =>
  values.map((value, index) => ({
    id: String(index),
    monitorId: '1',
    value,
    recordedAt: `2026-12-${30 - index}T10:00:00+00:00`,
    carried: false,
  }));

const monitor: Monitor = {
  id: '1',
  url: 'https://tienda.test/p/1',
  title: 'Ejemplo: teclado 27"',
  alertRule: 'PRICE_DROP',
  lastValue: '19,99 €',
  lastCheckedAt: null,
  intervalHours: 24,
  status: 'ACTIVE',
  retryAt: null,
  photo: null,
};

const lines = (language: Locale, ...values: string[]) =>
  historyCsv(translator(language), language, monitor, entries(...values)).split('\r\n');

const at = (day: number, hour = 10) => Date.UTC(2026, 11, day, hour);
const NOW = at(31);
const price = (amount: string) => ({ kind: 'price', amount, currency: '€' });

describe('timeline', () => {
  it('cada valor dura hasta el siguiente, sin salirse de lo que se dibuja', () => {
    const history = entries('1.299,00 €', 'Consultar', '1.399,00 €', '1.499,00 €');
    expect(timeline('PRICE_DROP', history, at(28, 12), NOW)).toEqual([
      { from: at(28, 12), to: at(29), reading: price('1399.00') },
      { from: at(29), to: at(30), reading: { kind: 'unknown' } },
      { from: at(30), to: NOW, reading: price('1299.00') },
    ]);
  });

  it('se detiene en la última revisión', () => {
    expect(timeline('STOCK', entries('Agotado'), at(1), at(30, 20)).map(({ to }) => to)).toEqual([at(30, 20)]);
  });
});

describe('changesOf', () => {
  it('un «no lo sé» no es un cambio y el mismo precio escrito de otra forma tampoco', () => {
    expect(changesOf('ANY', entries('19,90 €', 'Consultar', '€19.90'))).toEqual([]);
    expect(changesOf('ANY', entries('18,90 €', 'Consultar', '19,90 €'))).toEqual([
      { at: at(30), before: price('19.90'), after: price('18.90') },
    ]);
  });
});

describe('summarize', () => {
  it.each([
    ['falla, aunque haya cambiado', { status: 'ERROR' }, NOW, 'failing'],
    ['cambió hace un día', {}, NOW, 'changed'],
    ['cambió hace más de una semana', {}, at(30) + 8 * 86_400_000, 'rest'],
    ['en pausa', { status: 'PAUSED' }, NOW, 'rest'],
  ] as const)('%s', (_name, patch, now, group) => {
    expect(summarize({ ...monitor, ...patch }, entries('19,99 €', '24,99 €'), now)).toMatchObject({
      group,
      before: price('24.99'),
    });
  });

  it('el alta no es un cambio', () => {
    expect(summarize(monitor, entries('19,99 €'), NOW)).toMatchObject({ group: 'rest', before: null });
  });

  it('si hoy no se sabe, recuerda lo último que se supo', () => {
    const unsure: Monitor = { ...monitor, alertRule: 'ANY', lastValue: 'Consultar' };
    expect(summarize(unsure, entries('Consultar', '24,99 €'), NOW)).toMatchObject({
      group: 'rest',
      current: { kind: 'unknown' },
      before: price('24.99'),
    });
  });
});

const make = (id: string, patch: Partial<Monitor>): Monitor => ({ ...monitor, id, ...patch });

it('la lista pone antes los errores sin reintento y al final lo pausado', () => {
  const groups = groupRows(
    [
      make('pausa', { status: 'PAUSED' }),
      make('normal', {}),
      make('reintento', { status: 'ERROR', retryAt: '2026-12-31T12:00:00Z' }),
      make('parado', { status: 'ERROR' }),
    ],
    [],
    NOW,
  );
  expect(groups.failing.map((row) => row.monitor.id)).toEqual(['parado', 'reintento']);
  expect(groups.changed).toEqual([]);
  expect(groups.rest.map((row) => row.monitor.id)).toEqual(['normal', 'pausa']);
});

it('la línea dibuja 30 días en FREE o con un plan desconocido, y 40 en los de pago', () => {
  expect(['FREE', 'OTRO', 'PRO', 'AGENCY'].map(lineDays)).toEqual([30, 30, 40, 40]);
});

describe('historyCsv', () => {
  it('en español usa punto y coma, coma decimal y marca de Excel', () => {
    const [header, row, end] = lines('es', '1.299,50 €');
    expect(header).toBe('\uFEFF"Producto";"URL";"Fecha (UTC)";"Valor";"Moneda";"Texto de la tienda"');
    expect(row).toBe(
      '"Ejemplo: teclado 27""";"https://tienda.test/p/1";"2026-12-30T10:00:00.000Z";"1299,50";"€";"1.299,50 €"',
    );
    expect(end).toBe('');
  });

  it('en inglés usa coma y punto decimal', () => {
    expect(lines('en', '1.299,50 €')[1]).toContain('"1299.50","€","1.299,50 €"');
  });

  it('un dato dudoso dice que no se sabe y conserva el texto', () => {
    expect(lines('es', 'Consultar')[1]).toContain('"No lo sé";"";"Consultar"');
  });

  it('el valor que ya regía al empezar el plazo no es una fila', () => {
    const [latest, older] = entries('18 €', '19 €');
    if (!latest || !older) throw new Error('Faltan datos');
    const csv = historyCsv(translator('es'), 'es', monitor, [latest, { ...older, carried: true }]);
    expect(csv).toContain('18 €');
    expect(csv).not.toContain('19 €');
  });

  it.each(['=HYPERLINK("http://x")', '+1', '-1', '@x', '\t=1'])('no deja fórmulas: %j', (value) => {
    expect(lines('es', value)[1]?.endsWith(`"'${value.replaceAll('"', '""')}"`)).toBe(true);
  });
});

it.each([
  ['Ejemplo: Teclado Ñandú 27"', 'nylo-ejemplo-teclado-nandu-27-2026-12-31.csv'],
  ['在庫', 'nylo-historial-2026-12-31.csv'],
])('csvName(%j)', (title, name) => {
  expect(csvName(title, new Date('2026-12-31T12:00:00Z'))).toBe(name);
});
