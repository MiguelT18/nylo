import { describe, expect, it } from 'vitest';
import { brush, createRope, resize, step, type Rope } from '../src/lib/rope.ts';

const DT = 1 / 120;
const run = (rope: Rope, seconds: number, wind = 0) => {
  for (let i = 0; i < seconds / DT; i += 1) step(rope, DT, wind);
};
const hole = (rope: Rope) => rope.nodes.at(-2) as Rope['nodes'][number];

describe('hilo de las etiquetas', () => {
  it('colgado y sin viento se queda quieto y vertical', () => {
    const rope = createRope(300, 40);
    run(rope, 2);
    expect(hole(rope).x).toBeCloseTo(0, 3);
    expect(hole(rope).y).toBeCloseTo(300, 0);
  });

  it('al rozarlo se dobla sin estirarse y vuelve a su sitio', () => {
    const rope = createRope(300, 40);
    const middle = rope.nodes[6] as Rope['nodes'][number];
    brush(rope, { x: -30, y: middle.y }, { x: 30, y: middle.y }, 0.1, 40, DT);
    // Doblado: el punto rozado se adelanta a la recta entre el clavo y el ojal.
    let bend = 0;
    for (let i = 0; i < 12; i += 1) {
      step(rope, DT, 0);
      bend = Math.max(bend, middle.x - (hole(rope).x * middle.y) / hole(rope).y);
      expect(Math.hypot(hole(rope).x, hole(rope).y)).toBeLessThanOrEqual(300.5);
    }
    expect(bend).toBeGreaterThan(6);
    run(rope, 20);
    expect(Math.abs(hole(rope).x)).toBeLessThan(1);
  });

  it('al crecer la página, el ojal baja con el hilo al momento', () => {
    const rope = createRope(300, 40, -48);
    resize(rope, 420);
    expect(hole(rope).y).toBeCloseTo(372, 0);
    run(rope, 1);
    expect(hole(rope).y).toBeCloseTo(372, 0);
    expect(rope.nodes.at(-1)?.y).toBeCloseTo(412, 0);
  });

  it('un roce lejos no lo mueve', () => {
    const rope = createRope(300, 40);
    brush(rope, { x: 200, y: 0 }, { x: 260, y: 300 }, 0.1, 40, DT);
    run(rope, 0.2);
    expect(hole(rope).x).toBeCloseTo(0, 3);
  });
});
