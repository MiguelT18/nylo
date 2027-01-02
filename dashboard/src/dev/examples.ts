// Productos rotulados «Ejemplo» para ver y probar el panel en desarrollo. No son tiendas reales.

/** `values`: [horas atrás, texto de la tienda], del más antiguo al más reciente. */
export interface Example {
  title: string;
  rule: 'ANY' | 'PRICE_DROP' | 'STOCK';
  status: 'ACTIVE' | 'PAUSED' | 'ERROR';
  /** Horas desde la última revisión; `null` si nunca se revisó. */
  checked: number | null;
  retry?: number;
  values: [number, string][];
  /** Un dibujo que hace de foto. */
  photo?: string;
}

const drawing = (background: string, shapes: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${background}" d="M0 0h64v64H0z"/>${shapes}</svg>`)}`;
const keys = [0, 1, 2].flatMap((row) => [0, 1, 2, 3, 4, 5].map((column) => `M${10 + column * 7.5} ${25 + row * 7}h5v4.5h-5z`)).join('');

export const examples: Example[] = [
  {
    title: 'Ejemplo: teclado mecánico K2',
    photo: drawing('#cfe3f1', `<rect x="6" y="20" width="52" height="28" rx="4" fill="#2c3a4a"/><path fill="#f4f7fa" d="${keys}"/>`),
    rule: 'PRICE_DROP',
    status: 'ACTIVE',
    checked: 0.2,
    values: [[960, '129,00 €'], [790, '119,00 €'], [610, '124,90 €'], [420, '109,00 €'], [250, '114,00 €'], [26, '89,90 €']],
  },
  {
    title: 'Ejemplo: cafetera de goteo con jarra térmica de acero y temporizador',
    rule: 'STOCK',
    status: 'ACTIVE',
    checked: 3,
    values: [[500, 'En stock'], [120, 'Últimas unidades en stock'], [30, 'Agotado']],
  },
  {
    title: 'Ejemplo: monitor 27 pulgadas',
    rule: 'ANY',
    status: 'ACTIVE',
    checked: 5,
    values: [[400, '1.299,00 €'], [200, 'Consultar disponibilidad'], [90, '1.349,00 €']],
  },
  { title: 'Ejemplo: auriculares Aura', rule: 'ANY', status: 'ACTIVE', checked: 1, values: [[300, '59,95 €'], [40, 'Consultar en tienda']] },
  { title: 'Ejemplo: mochila de 30 litros', photo: drawing('#f3e2b8', '<path d="M24 18a8 8 0 0 1 16 0" fill="none" stroke="#22543d" stroke-width="4"/><rect x="14" y="17" width="36" height="38" rx="10" fill="#2f855a"/><rect x="20" y="35" width="24" height="14" rx="4" fill="#22543d"/>'), rule: 'PRICE_DROP', status: 'ERROR', checked: 31, retry: 0.7, values: [[700, '$79.00'], [350, '$72.50']] },
  { title: 'Ejemplo: lámpara de escritorio', rule: 'STOCK', status: 'ERROR', checked: 130, values: [[600, 'En stock']] },
  { title: 'Ejemplo: silla plegable', photo: drawing('#eadcf5', '<path d="M20 10l4 26h20M24 36l-6 20M44 36l-20 20M44 36l4 20" fill="none" stroke="#5b3a8c" stroke-width="5" stroke-linecap="round"/>'), rule: 'PRICE_DROP', status: 'PAUSED', checked: 340, values: [[800, '49,00 €'], [500, '45,00 €']] },
  { title: 'Ejemplo: botella isotérmica', rule: 'PRICE_DROP', status: 'ACTIVE', checked: null, values: [[0.1, '24,95 €']] },
];
