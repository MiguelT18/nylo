import { describe, expect, it } from 'vitest';
import { countryList, dialOf, formatPhone, fromInternational, guessCountry, toE164 } from '../src/lib/phone.ts';

describe('teléfono', () => {
  it.each([
    ['US', '2015550123', '(201) 555-0123'],
    ['ES', '612345678', '612 34 56 78'],
    ['GB', '7911123456', '7911 123456'],
    ['CO', '3001234567', '300 1234567'],
  ] as const)('da formato a un número de %s', (country, digits, shown) => {
    expect(formatPhone(country, digits)).toBe(shown);
  });

  it('solo deja cifras y no pasa de quince', () => {
    expect(formatPhone('ES', 'abc')).toBe('');
    expect(formatPhone('ES', '1'.repeat(30)).replace(/\D/g, '')).toHaveLength(15);
  });

  it.each([
    ['ES', '612 34 56 78', '+34612345678'],
    ['US', '(201) 555-0123', '+12015550123'],
    ['GB', '07911 123456', '+447911123456'],
  ] as const)('pasa a E.164 un número de %s', (country, shown, phone) => expect(toE164(country, shown)).toBe(phone));

  it.each(['', '123', '6123456789012345'])('rechaza «%s»', (value) => expect(toE164('ES', value)).toBeNull());

  it('reconoce el país de un número pegado con «+»', () => {
    expect(fromInternational('+57 300 1234567')).toEqual({ country: 'CO', national: '3001234567' });
    expect(fromInternational('612345678')).toBeNull();
  });

  it('elige el país del navegador o el de respaldo', () => {
    expect(guessCountry(['es', 'es-CO'], 'ES')).toBe('CO');
    expect(guessCountry(['eu-ZZ'], 'US')).toBe('US');
    expect(dialOf('CO')).toBe('57');
  });

  it('lista todos los países con su nombre en el idioma de la página', () => {
    const list = countryList('es');
    expect(list.length).toBeGreaterThan(200);
    expect(list.find((country) => country.code === 'DE')?.name).toBe('Alemania');
  });
});
