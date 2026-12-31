import type { StockState } from '../types/index.ts';

// Todo está sin tildes y con espacios sencillos, como lo deja `simplify`.
const OUT_OF_STOCK = [
  'out of stock|not in stock|sold out|unavailable|not available|no longer available|outofstock|soldout',
  'agotad[oa]s?|sin (?:stock|existencias)|fuera de stock|no hay (?:stock|existencias)|no disponibles?',
  'ausverkauft|vergriffen|nicht (?:auf lager|lagernd|vorratig|lieferbar|verfugbar)',
  '(?:en )?rupture(?: de stock)?|epuisee?s?|indisponibles?|non disponibles?',
  'esaurit[oaie]|non disponibil[ei]',
  'esgotad[oa]s?|indisponive(?:l|is)|sem (?:stock|estoque)|fora de estoque',
  'slut(?:sald)?(?: i lager)?|ej i lager|niet op voorraad|uitverkocht',
].join('|');

const IN_STOCK = [
  'in stock|available|instock',
  'en stock|con stock|en existencias|hay (?:stock|existencias)|disponibles?',
  'auf lager|lagernd|vorratig|(?:sofort )?(?:lieferbar|verfugbar)',
  'disponibil[ei]|disponive(?:l|is)|em (?:stock|estoque)|(?:finns )?i lager|op voorraad',
].join('|');

// «Stock: 5» lo dice; «Stock» a secas, no. `lagervara` es «artículo de almacén».
const NEEDS_QUANTITY = 'stock|existencias|lagerbestand|lagervara';

// Lo único que puede acompañar al estado sin ponerlo en duda.
const HARMLESS = [
  // Artículo y momento.
  'producto|articulo|product|item|produit|artikel|prodotto|produto|actualmente|currently|now|actuellement|aktuell|derzeit|zurzeit|momentan',
  'temporalmente|temporarily|temporairement|inmediatamente|immediately|immediatement|sofort',
  // Cantidad.
  'mas de|more than|plus de|mehr als|uber|solo|solamente|only|nur|noch|seulement|seul\\(e\\)|seule?|quedan?|left|ultimas|unidad(?:es)?',
  'uds?|units?|items|pcs|pieces?|stuck|stk|st|pezz[io]|quantite|quantity|cantidad|menge',
  // Entrega y botones de aviso.
  'for delivery|lieferzeit|leveranstid|avisame|notify me|alerte disponibilite',
].join('|');

const DELIVERY_DAYS = /(?:ca\.? ?)?\d+ ?[-–] ?\d+ (?:dias?(?: laborables)?|days?|working days|jours?(?: ouvres)?|(?:werk)?tagen?|(?:var)?dagar|giorni)(?!\p{L})/gu;
const QUANTITY = /(?<!\p{N})(?:\d{1,3}(?:[.,]\d{3})+|\d+) ?\+?(?![\p{L}\p{N}])/gu;

const words = (source: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'gu');
const OUT_WORDS = words(OUT_OF_STOCK);
const IN_WORDS = words(IN_STOCK);
const QUANTITY_WORDS = words(NEEDS_QUANTITY);
const HARMLESS_WORDS = words(HARMLESS);

/** Sin mayúsculas, tildes ni guiones entre palabras. */
function simplify(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/(?<=\p{L})[_-]+(?=\p{L})/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lee la disponibilidad de un texto en es, en, de, fr, it, pt, sv y nl. Solo
 * responde si entiende el texto entero: cualquier palabra de más («Notificarme
 * cuando esté disponible»), una pregunta o dos estados a la vez dan `UNKNOWN`.
 */
export function toStockState(raw: string): StockState {
  const text = simplify(raw);
  if (text === 'true' || text === '1') return 'IN_STOCK';
  if (text === 'false' || text === '0') return 'OUT_OF_STOCK';

  const quantities: number[] = [];
  let out = false;
  let inStock = false;
  let needsQuantity = false;
  const rest = text
    .replace(DELIVERY_DAYS, ' ')
    .replace(/(?<=\p{L}) ?[-–—] (?=[\p{L}\d])/gu, ' ')
    .replace(OUT_WORDS, () => ((out = true), ' '))
    .replace(IN_WORDS, () => ((inStock = true), ' '))
    .replace(QUANTITY_WORDS, () => ((needsQuantity = true), ' '))
    .replace(QUANTITY, (number) => {
      quantities.push(Number(number.replace(/\D/g, '')));
      return ' ';
    })
    .replace(HARMLESS_WORDS, ' ');

  // Los símbolos sueltos son adorno, salvo los que cambian el sentido.
  if (/[\p{L}\p{N}?¿<%-]/u.test(rest) || quantities.length > 1) return 'UNKNOWN';

  const [quantity] = quantities;
  if (out) return inStock || needsQuantity || quantity ? 'UNKNOWN' : 'OUT_OF_STOCK';
  if (!inStock && !(needsQuantity && quantity !== undefined)) return 'UNKNOWN';
  return quantity === 0 ? 'OUT_OF_STOCK' : 'IN_STOCK';
}
