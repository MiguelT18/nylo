import { elementText, readValue, type Reading } from '@nylo/shared';

export type Doubt = 'selector.empty' | 'selector.tooLong' | 'selector.several' | 'selector.split' | 'selector.unclear';

export interface Target {
  element: Element;
  /** El texto de la tienda, que es lo que se guarda y se compara. */
  text: string;
  reading: Reading;
  /** Por qué no se entiende; `null` si se entiende. */
  doubt: Doubt | null;
}

const MAX_TEXT = 80;

function explain(text: string, split: boolean): Doubt {
  if (text === '') return 'selector.empty';
  if (split) return 'selector.split';
  if ((text.match(/[€£$¥₹]/g) ?? []).length > 1) return 'selector.several';
  return text.length > MAX_TEXT ? 'selector.tooLong' : 'selector.unclear';
}

export function readElement(element: Element): Target {
  const { text, split } = elementText(element);
  const reading: Reading = text === '' || text.length > MAX_TEXT || split ? { kind: 'unknown' } : readValue('ANY', text);
  return { element, text, reading, doubt: reading.kind === 'unknown' ? explain(text, split) : null };
}

/** Dos lecturas dicen lo mismo, aunque una lleve más texto alrededor. */
function isSame(a: Reading, b: Reading): boolean {
  if (a.kind === 'price' && b.kind === 'price') return a.amount === b.amount && (a.currency === b.currency || !b.currency);
  return a.kind === 'stock' && b.kind === 'stock' && a.state === b.state;
}

/**
 * Lo que la persona quiere señalar. Muchas tiendas parten el precio en piezas
 * («19» «,99» «€»): al apuntar a una se elige el conjunto, para no vigilar medio
 * precio. Si el conjunto deja dudas sobre los céntimos, gana la duda.
 */
export function resolveTarget(element: Element): Target {
  let chosen = readElement(element);
  let parent = element.parentElement;
  for (let level = 0; parent && level < 4; level += 1, parent = parent.parentElement) {
    const wider = readElement(parent);
    if (wider.text.length > MAX_TEXT) break;
    // Un precio que ya trae sus decimales no espera céntimos de al lado.
    if (wider.doubt === 'selector.split' && chosen.reading.kind === 'price' && !chosen.reading.amount.includes('.')) return wider;
    if (wider.doubt) {
      // Con un precio completo dentro, lo que no se entiende son sus vecinos.
      if (chosen.reading.kind === 'stock' || (chosen.reading.kind === 'price' && chosen.reading.currency)) break;
    } else if (!isSame(chosen.reading, wider.reading)) {
      chosen = wider;
    }
  }
  return narrow(chosen);
}

/** Lo más pequeño que dice lo mismo: así un cambio en el nombre no parece del precio. */
function narrow(target: Target): Target {
  if (target.doubt) return target;
  const inner = [...target.element.children].map(readElement).find(
    ({ doubt, reading }) => !doubt && JSON.stringify(reading) === JSON.stringify(target.reading),
  );
  return inner ? narrow(inner) : target;
}

/** Shopify pide permiso para leer sus tiendas: hasta tenerlo, no se vigilan. */
export const isShopify = (page: Document, host: string): boolean =>
  /(?:^|\.)myshopify\.com$/.test(host) ||
  page.querySelector(
    '#shopify-features, meta[name^="shopify-"], script[src*="cdn.shopify.com"], link[href*="cdn.shopify.com"], script[src*="/cdn/shop/"], link[href*="/cdn/shop/"]',
  ) !== null;

/** El nombre que la página le da al producto. */
export function guessTitle(page: Document): string {
  const headings = [...page.querySelectorAll('h1')].map((heading) => elementText(heading).text).filter(Boolean);
  const shared = page.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim();
  const title = (headings.length === 1 && headings[0]) || shared || headings[0] || page.title;
  return title.replace(/\s+/g, ' ').trim().slice(0, 200);
}
