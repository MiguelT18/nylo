// Código ISO 3166 y prefijo telefónico.
export const COUNTRIES = [
  ['AR', '54'], ['BO', '591'], ['BR', '55'], ['CA', '1'], ['CL', '56'], ['CO', '57'], ['CR', '506'],
  ['CU', '53'], ['DE', '49'], ['DO', '1'], ['EC', '593'], ['ES', '34'], ['FR', '33'], ['GB', '44'],
  ['GT', '502'], ['HN', '504'], ['IT', '39'], ['MX', '52'], ['NI', '505'], ['PA', '507'], ['PE', '51'],
  ['PR', '1'], ['PT', '351'], ['PY', '595'], ['SV', '503'], ['US', '1'], ['UY', '598'], ['VE', '58'],
] as const;

export type CountryCode = (typeof COUNTRIES)[number][0];

export const dialOf = (code: CountryCode) => COUNTRIES.find(([iso]) => iso === code)?.[1] ?? '';

/** País según las preferencias del navegador (`es-CO` → `CO`). */
export function guessCountry(locales: readonly string[], fallback: CountryCode): CountryCode {
  for (const locale of locales) {
    const region = locale.split('-')[1]?.toUpperCase();
    const match = COUNTRIES.find(([iso]) => iso === region);
    if (match) return match[0];
  }
  return fallback;
}
