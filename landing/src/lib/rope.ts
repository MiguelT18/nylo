// Cuerda con un peso al final (integración de Verlet), para las etiquetas del Hero.
// Sin DOM: posiciones en píxeles y tiempos en segundos.

export interface Node {
  x: number;
  y: number;
  /** Posición del paso anterior: la diferencia es la velocidad. */
  px: number;
  py: number;
  /** Inversa de la masa; 0 es el clavo, que no se mueve. */
  w: number;
}

export interface Rope {
  /** Clavo, puntos del hilo, ojal de la etiqueta y centro de su peso. */
  nodes: Node[];
  /** Largo de cada tramo en reposo. */
  rest: number[];
}

const GRAVITY = 2600;
/** Freno del aire: el vaivén de la etiqueta se apaga en unos segundos. */
const DRAG = 0.55;
/** El hilo pierde antes la vibración, para que se vea doblar y no temblar. */
const THREAD_DRAG = 4;
const ITERATIONS = 14;

const node = (y: number, w: number): Node => ({ x: 0, y, px: 0, py: y, w });

export function createRope(length: number, weight: number, top = 0): Rope {
  const count = Math.max(4, Math.round(length / 24));
  const nodes = Array.from({ length: count + 1 }, (_, i) =>
    // El ojal y la etiqueta pesan mucho más que el hilo.
    node(top + (length * i) / count, i === 0 ? 0 : i === count ? 0.2 : 1),
  );
  nodes.push(node(top + length + weight, 0.12));
  return { nodes, rest: [...Array.from({ length: count }, () => length / count), weight] };
}

export function step({ nodes, rest }: Rope, dt: number, wind: number) {
  const keepTag = Math.exp(-DRAG * dt);
  const keepThread = Math.exp(-THREAD_DRAG * dt);
  nodes.forEach((n, i) => {
    if (n.w === 0) return;
    const keep = i >= nodes.length - 2 ? keepTag : keepThread;
    const vx = (n.x - n.px) * keep;
    const vy = (n.y - n.py) * keep;
    n.px = n.x;
    n.py = n.y;
    // El viento solo empuja la etiqueta, que es la que tiene superficie.
    n.x += vx + (i === nodes.length - 1 ? wind * dt * dt : 0);
    n.y += vy + GRAVITY * dt * dt;
  });

  const anchor = nodes[0] as Node;
  for (let pass = 0; pass < ITERATIONS; pass += 1) {
    rest.forEach((length, i) => {
      const a = nodes[i] as Node;
      const b = nodes[i + 1] as Node;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 1;
      const share = (distance - length) / distance / (a.w + b.w);
      a.x += dx * share * a.w;
      a.y += dy * share * a.w;
      b.x -= dx * share * b.w;
      b.y -= dy * share * b.w;
    });
    // Un hilo no se estira: ningún punto queda más lejos del clavo que su largo.
    let reach = 0;
    rest.forEach((length, i) => {
      reach += length;
      const n = nodes[i + 1] as Node;
      const distance = Math.hypot(n.x - anchor.x, n.y - anchor.y);
      if (distance <= reach) return;
      n.x = anchor.x + ((n.x - anchor.x) * reach) / distance;
      n.y = anchor.y + ((n.y - anchor.y) * reach) / distance;
    });
  }
}

/** Alarga o acorta el hilo sin perder el vaivén: se estira entero desde el clavo. */
export function resize({ nodes, rest }: Rope, length: number) {
  const top = (nodes[0] as Node).y;
  const before = rest.slice(0, -1).reduce((sum, part) => sum + part, 0);
  const ratio = length / before;
  rest.forEach((part, i) => {
    if (i < rest.length - 1) rest[i] = part * ratio;
  });
  // El peso cuelga del ojal a la misma distancia de siempre.
  const hole = nodes[nodes.length - 2] as Node;
  const lift = (hole.y - top) * (ratio - 1);
  nodes.forEach((n, i) => {
    if (i === 0) return;
    const shift = i === nodes.length - 1 ? lift : (n.y - top) * (ratio - 1);
    n.y += shift;
    n.py += shift;
  });
}

interface Point {
  x: number;
  y: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Distancia de un punto a un tramo y en qué parte del tramo cae. */
function near(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const at = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1));
  return { distance: Math.hypot(p.x - a.x - dx * at, p.y - a.y - dy * at), at };
}

/**
 * El cursor pasa de `from` a `to`: arrastra lo que toca hacia su propia velocidad.
 * La etiqueta pesa, así que cede menos que el hilo.
 */
export function brush({ nodes }: Rope, from: Point, to: Point, seconds: number, tagRadius: number, dt: number) {
  const vx = (to.x - from.x) / seconds;
  const vy = (to.y - from.y) / seconds;
  const speed = Math.hypot(vx, vy);
  if (speed === 0) return;
  // El cursor puede saltar más que el grosor del hilo: se recorre su camino.
  const samples = Math.min(40, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 5) + 1);
  const last = nodes.length - 2;

  for (let i = 0; i <= last; i += 1) {
    const a = nodes[i] as Node;
    const b = nodes[i + 1] as Node;
    const tag = i === last;
    const radius = tag ? tagRadius : 10;
    for (let s = 1; s <= samples; s += 1) {
      const point = { x: from.x + ((to.x - from.x) * s) / samples, y: from.y + ((to.y - from.y) * s) / samples };
      const hit = near(point, a, b);
      if (hit.distance > radius) continue;
      const limit = tag ? 260 : 700;
      const scale = Math.min(1, limit / speed);
      for (const [n, share] of [
        [a, 1 - hit.at],
        [b, hit.at],
      ] as const) {
        if (n.w === 0) continue;
        const pull = (tag ? 0.35 : 0.8) * share;
        const nvx = (n.x - n.px) / dt;
        const nvy = (n.y - n.py) / dt;
        n.px = n.x - (nvx + (vx * scale - nvx) * pull) * dt;
        n.py = n.y - (nvy + (vy * scale - nvy) * pull) * dt;
        if (tag) continue;
        // El dedo arrastra el hilo consigo antes de soltarlo: así se ve doblado.
        const shift = Math.max(-22, Math.min(22, to.x - from.x)) * share;
        n.x += shift;
        n.px += shift * 0.96;
      }
      break;
    }
  }
}
