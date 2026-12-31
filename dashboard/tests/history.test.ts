import type { Locale } from '@nylo/shared';
import { describe, expect, it } from 'vitest';
import { translator } from '../src/i18n/index.ts';
import { csvName, historyCsv } from '../src/lib/csv.ts';
import type { HistoryEntry, Monitor } from '../src/lib/monitors.ts';
import { priceSeries } from '../src/lib/series.ts';

const entries = (...values: string[]): HistoryEntry[] =>
  values.map((value, index) => ({ id: String(index), value, recordedAt: `2026-12-${30 - index}T10:00:00+00:00` }));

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
};

const lines = (language: Locale, ...values: string[]) =>
  historyCsv(translator(language), language, monitor, entries(...values)).split('\r\n');

describe('priceSeries', () => {
  it('ordena del más antiguo al más reciente y corta donde no se sabe', () => {
    expect(priceSeries('PRICE_DROP', entries('1.299,00 €', 'Consultar', '1.399,00 €'))).toEqual({
      currency: '€',
      points: [
        { at: Date.parse('2026-12-28T10:00:00Z'), amount: '1399.00' },
        { at: Date.parse('2026-12-29T10:00:00Z'), amount: null },
        { at: Date.parse('2026-12-30T10:00:00Z'), amount: '1299.00' },
      ],
    });
  });

  it('no mezcla monedas', () => {
    expect(priceSeries('PRICE_DROP', entries('$20', '19 €'))?.points.map(({ amount }) => amount)).toEqual([null, '20']);
  });

  it.each([[[]], [['En stock', 'Agotado']]])('sin precios no hay serie: %j', (values) => {
    expect(priceSeries('ANY', entries(...values))).toBeNull();
  });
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
