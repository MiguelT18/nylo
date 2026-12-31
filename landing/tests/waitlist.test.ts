import { afterEach, describe, expect, it, vi } from 'vitest';
import { dialOf, guessCountry } from '../src/lib/countries.ts';
import { joinWaitlist, normalizeEmail, toE164 } from '../src/lib/waitlist.ts';

describe('correo', () => {
  it('quita espacios y pasa a minúsculas', () => {
    expect(normalizeEmail('  Ana@Tienda.COM ')).toBe('ana@tienda.com');
  });

  it.each(['', 'ana', 'ana@tienda', 'a na@tienda.com', 'a@@tienda.com', `${'a'.repeat(250)}@x.co`])(
    'rechaza «%s»',
    (raw) => expect(normalizeEmail(raw)).toBeNull(),
  );
});

describe('teléfono', () => {
  it.each([
    ['34', '612 34 56 78', '+34612345678'],
    ['52', '(55) 1234-5678', '+525512345678'],
    ['44', '07911 123456', '+447911123456'],
    ['39', '06 1234 5678', '+390612345678'],
    ['34', '+57 300 1234567', '+573001234567'],
  ])('une %s con «%s»', (dial, raw, phone) => expect(toE164(dial, raw)).toBe(phone));

  it.each(['', '123', 'abc612345678', '6123456789012345', '+0123456789', '612+345678'])('rechaza «%s»', (raw) =>
    expect(toE164('34', raw)).toBeNull(),
  );

  it('elige el país del navegador o el de respaldo', () => {
    expect(guessCountry(['es', 'es-CO'], 'ES')).toBe('CO');
    expect(guessCountry(['eu-ZZ'], 'US')).toBe('US');
    expect(dialOf('CO')).toBe('57');
  });
});

describe('envío', () => {
  afterEach(() => vi.unstubAllGlobals());
  const backend = { url: 'http://127.0.0.1:54321', key: 'anon' };

  it('llama a la función de la base con la clave pública', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    await joinWaitlist(backend, 'ana@tienda.com', 'es', 'token');
    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:54321/rest/v1/rpc/join_waitlist',
      expect.objectContaining({
        method: 'POST',
        body: '{"p_email":"ana@tienda.com","p_language":"es","p_token":"token"}',
      }),
    );
  });

  it('falla si el servidor no acepta', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(null, { status: 500 })));
    await expect(joinWaitlist(backend, 'ana@tienda.com', 'es', 'token')).rejects.toThrow('500');
  });
});
