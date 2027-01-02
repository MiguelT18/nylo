import { expect, it } from 'vitest';
import { planWith, previousIntervals } from '../src/lib/intervals.ts';
import type { Monitor } from '../src/lib/monitors.ts';

const monitor = (id: string, intervalHours: Monitor['intervalHours']) => ({ id, intervalHours }) as Monitor;

it('sabe desde qué plan se permite cada frecuencia', () => {
  expect([24, 6, 1].map((hours) => planWith(hours as Monitor['intervalHours']))).toEqual(['FREE', 'PRO', 'AGENCY']);
});

it('solo cambia los que tienen otra frecuencia, y recuerda cuál era', () => {
  const previous = previousIntervals([monitor('a', 24), monitor('b', 6), monitor('c', 24), monitor('d', 1)], 6);
  expect([...previous]).toEqual([
    [24, ['a', 'c']],
    [1, ['d']],
  ]);
});

it('si todos la tienen ya, no hay nada que cambiar', () => {
  expect(previousIntervals([monitor('a', 6), monitor('b', 6)], 6).size).toBe(0);
});
