import { isGoogleOn } from '@nylo/session';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

const answering = (body: unknown, status = 200) => {
  const request = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', request);
  return request;
};

describe('isGoogleOn', () => {
  it.each([
    [{ external: { google: true } }, true],
    [{ external: { google: false } }, false],
    [{}, false],
  ])('%j → %s', async (body, expected) => {
    const request = answering(body);
    expect(await isGoogleOn('https://base.ejemplo.test', 'clave')).toBe(expected);
    expect(request.mock.calls[0]?.[0]).toBe('https://base.ejemplo.test/auth/v1/settings');
  });

  it('si no se puede saber, falla en vez de decir que no', async () => {
    answering({}, 503);
    await expect(isGoogleOn('https://base.ejemplo.test', 'clave')).rejects.toThrow('503');
  });
});
