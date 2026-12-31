import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlreadyError, joinWaitlist, normalizeEmail, TooManyError } from '../src/lib/waitlist.ts';

describe('correo', () => {
  it('quita espacios y pasa a minúsculas', () => {
    expect(normalizeEmail('  Ana@Tienda.COM ')).toBe('ana@tienda.com');
  });

  it.each(['', 'ana', 'ana@tienda', 'a na@tienda.com', 'a@@tienda.com', `${'a'.repeat(250)}@x.co`])(
    'rechaza «%s»',
    (raw) => expect(normalizeEmail(raw)).toBeNull(),
  );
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

  it('avisa si el correo ya estaba', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response('false', { status: 200 })));
    await expect(joinWaitlist(backend, 'ana@tienda.com', 'es', 'token')).rejects.toThrow(AlreadyError);
  });

  it('distingue el exceso de envíos', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(null, { status: 429 })));
    await expect(joinWaitlist(backend, 'ana@tienda.com', 'es', 'token')).rejects.toThrow(TooManyError);
  });

  it('falla si el servidor no acepta', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(null, { status: 500 })));
    await expect(joinWaitlist(backend, 'ana@tienda.com', 'es', 'token')).rejects.toThrow('500');
  });
});
