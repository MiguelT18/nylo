// Teléfonos por país. Pesa: solo se carga al pedir el aviso por WhatsApp.
import { AsYouType, getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';

export type { CountryCode };

// Banderas propias: Windows no dibuja las de emoji.
const flags = import.meta.glob<string>('/node_modules/country-flag-icons/3x2/*.svg', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});

export const flagOf = (code: CountryCode) => flags[`/node_modules/country-flag-icons/3x2/${code}.svg`];

export const dialOf = (code: CountryCode) => getCountryCallingCode(code);

export function countryList(lang: string) {
  const names = new Intl.DisplayNames([lang], { type: 'region' });
  return getCountries()
    .map((code) => ({ code, dial: dialOf(code), name: names.of(code) ?? code }))
    .toSorted((a, b) => a.name.localeCompare(b.name, lang));
}

export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** País según las preferencias del navegador (`es-CO` → `CO`). */
export function guessCountry(locales: readonly string[], fallback: CountryCode): CountryCode {
  const known = new Set<string>(getCountries());
  for (const locale of locales) {
    const region = locale.split('-')[1]?.toUpperCase();
    if (region && known.has(region)) return region as CountryCode;
  }
  return fallback;
}

/** Espacios, guiones y paréntesis según se escribe, como se usan en cada país. */
export function formatPhone(country: CountryCode, value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 15);
  const national = new AsYouType(country).input(digits);
  if (national !== digits || digits.length < 4) return national;
  // Sin el prefijo de salida (el 0 británico, por ejemplo) solo sirve el formato internacional.
  const dial = dialOf(country);
  return new AsYouType().input(`+${dial}${digits}`).slice(dial.length + 1).trim() || digits;
}

/** El número en formato E.164, o `null` si le faltan o le sobran cifras. */
export function toE164(country: CountryCode, value: string): string | null {
  const phone = parsePhoneNumberFromString(value, country);
  return phone?.isPossible() && phone.number.length >= 8 ? phone.number : null;
}

/** Un número pegado con «+» trae su país. */
export function fromInternational(value: string) {
  const phone = value.trim().startsWith('+') ? parsePhoneNumberFromString(value) : undefined;
  return phone?.country ? { country: phone.country, national: phone.nationalNumber as string } : null;
}
