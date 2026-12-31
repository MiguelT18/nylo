// Un número, con espacios de la misma línea (normal, duro, fino o estrecho) o
// apóstrofos como posibles separadores de miles: un salto de línea o un
// tabulador separa dos textos distintos. El punto pegado a una letra («Rs.1,299») pertenece a la abreviatura.
const NUMBER = /\d{1,3}(?:[ \u00A0\u2009\u202F'’]\d{3})+(?!\d)(?:[.,]\d+)?|(?:(?<!\p{L})[.,])?\d[\d.,]*/gu;
const DOT_GROUPS = /^[1-9]\d{0,2}(?:\.\d{3})+$/;
// Admite también los grupos de dos cifras de la India: 1,29,999.
const COMMA_GROUPS = /^[1-9]\d{0,2}(?:,\d{2,3})*,\d{3}$/;

// «379€95»: el símbolo hace de coma. Solo vale si después no hay nada más que
// el impuesto, porque «5€10 unidades» puede ser un precio pegado a otro texto.
const SYMBOL_AS_DECIMAL =
  /^[^\d€£$]*(?<integer>\d{1,3}(?:[ \u00A0\u2009\u202F.,'’]\d{3})+|\d+)[€£$](?<cents>\d{2})(?:\s*(?:TTC|HT|IVA|TVA)\.?)?\s*$/iu;

function isGrouped(text: string): boolean {
  return DOT_GROUPS.test(text) || COMMA_GROUPS.test(text);
}

function toDecimal(integer: string, fraction: string): string {
  const digits = integer.replace(/^0+(?=\d)/, '') || '0';
  return fraction ? `${digits}.${fraction}` : digits;
}

/**
 * Convierte un precio escrito para personas en un decimal con punto y sin
 * miles («1.299,50 €» → «1299.50»). Devuelve `null` (INVALID_PRICE) si no hay
 * un único número interpretable. Reglas en docs/06-logica-precios-y-alertas.md.
 */
export function normalizePrice(raw: string): string | null {
  const { integer: whole, cents } = SYMBOL_AS_DECIMAL.exec(raw)?.groups ?? {};
  if (whole && cents) return toDecimal(whole.replace(/\D/g, ''), cents);

  const numbers = raw.match(NUMBER) ?? [];
  const [first] = numbers;
  if (first === undefined || numbers.length > 1) return null;

  const text = first.replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
  if (isGrouped(text)) return toDecimal(text.replace(/[.,]/g, ''), '');

  // El separador más a la derecha es el decimal; lo anterior solo puede llevar miles.
  const decimalAt = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  if (decimalAt === -1) return toDecimal(text, '');

  const integer = text.slice(0, decimalAt);
  const separator = text.charAt(decimalAt);
  if (integer.includes(separator) || (/[.,]/.test(integer) && !isGrouped(integer))) return null;
  return toDecimal(integer.replace(/[.,]/g, ''), text.slice(decimalAt + 1));
}

/** Compara dos precios normalizados sin coma flotante: negativo si `a` es menor. */
export function comparePrices(a: string, b: string): number {
  const [aInteger = '0', aFraction = ''] = a.split('.');
  const [bInteger = '0', bFraction = ''] = b.split('.');
  const scale = Math.max(aFraction.length, bFraction.length);
  const difference = BigInt(aInteger + aFraction.padEnd(scale, '0')) - BigInt(bInteger + bFraction.padEnd(scale, '0'));
  if (difference === 0n) return 0;
  return difference < 0n ? -1 : 1;
}
