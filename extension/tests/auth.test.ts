import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkEmail,
  finishSignIn,
  startGoogle,
  readPendingLink,
  restoreSession,
  secondsToResend,
  sendMagicLink,
} from '../src/lib/auth.ts';

const PAGE = 'chrome-extension://nylo/index.html';
let saved: Map<string, string>;

beforeEach(() => {
  saved = new Map();
  vi.stubGlobal('location', new URL(PAGE));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const clientWith = (auth: Record<string, unknown>) => ({ auth }) as unknown as SupabaseClient;
const sending = (error: { code?: string } | null) => {
  const signInWithOtp = vi.fn<() => Promise<unknown>>(async () => ({ error }));
  return { client: clientWith({ signInWithOtp }), signInWithOtp };
};

const finish = (address: string, exchanged: unknown, current: unknown) => {
  const exchangeCodeForSession = vi.fn<() => Promise<unknown>>(async () => ({ data: { session: exchanged } }));
  const client = clientWith({ exchangeCodeForSession, getSession: async () => ({ data: { session: current } }) });
  return { result: finishSignIn(client, new URL(address)), exchangeCodeForSession };
};

const restore = (session: unknown, getSession = () => {}) =>
  restoreSession(
    clientWith({
      getSession: async () => {
        getSession();
        return { data: { session } };
      },
    }),
    'sesion',
  );

describe('checkEmail', () => {
  it.each([
    ['  ana@tienda.com ', { email: 'ana@tienda.com' }],
    ['', { error: 'auth.emailRequired' }],
    ['   ', { error: 'auth.emailRequired' }],
    ['ana@tienda', { error: 'auth.emailInvalid' }],
    ['ana tienda@x.com', { error: 'auth.emailInvalid' }],
    [`${'a'.repeat(250)}@x.com`, { error: 'auth.emailInvalid' }],
  ])('%j', (raw, expected) => {
    expect(checkEmail(raw)).toEqual(expected);
  });
});

describe('secondsToResend', () => {
  it.each([
    [0, 60],
    [1, 60],
    [59_001, 1],
    [60_000, 0],
    [-5_000, 60],
  ])('a los %i ms faltan %i s', (elapsed, seconds) => {
    expect(secondsToResend(1_000_000, 1_000_000 + elapsed)).toBe(seconds);
  });
});

describe('sendMagicLink', () => {
  it('vuelve a la extensión, manda el idioma y recuerda el envío una hora', async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const { client, signInWithOtp } = sending(null);
    expect(await sendMagicLink(client, 'ana@tienda.com', 'en')).toBeNull();
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@tienda.com',
      options: { emailRedirectTo: 'chrome-extension://nylo/auth.html', data: { language: 'en' } },
    });
    expect(await readPendingLink()).toEqual({ email: 'ana@tienda.com', sentAt: 1_000_000 });
    vi.advanceTimersByTime(3_600_000);
    expect(await readPendingLink()).toBeNull();
  });

  it.each([
    ['over_email_send_rate_limit', 'auth.tooMany'],
    ['email_address_invalid', 'auth.emailInvalid'],
    ['unexpected_failure', 'common.error'],
    [undefined, 'common.error'],
  ])('error %s → %s, sin anotar el envío', async (code, key) => {
    expect(await sendMagicLink(sending({ code }).client, 'ana@tienda.com', 'es')).toBe(key);
    expect(await readPendingLink()).toBeNull();
  });
});

describe('finishSignIn', () => {
  it('canjea el código y olvida el envío', async () => {
    await sendMagicLink(sending(null).client, 'ana@tienda.com', 'es');
    const { result, exchangeCodeForSession } = finish('https://x.test/auth.html?code=abc', {}, null);
    expect(await result).toBe('entered');
    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(await readPendingLink()).toBeNull();
  });

  it('T-AUTH-01: un enlace caducado o usado se rechaza', async () => {
    const { result, exchangeCodeForSession } = finish('https://x.test/auth.html?error_code=otp_expired', null, null);
    expect(await result).toBe('badLink');
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(await finish('https://x.test/auth.html?code=usado', null, null).result).toBe('badLink');
  });

  it('un enlace usado no molesta a quien ya entró', async () => {
    expect(await finish('https://x.test/auth.html?code=usado', null, {}).result).toBe('entered');
  });
});

const going = (error: object | null = null) => {
  const signInWithOAuth = vi.fn<() => Promise<unknown>>(async () => ({ data: { url: 'https://g.test' }, error }));
  return { client: clientWith({ signInWithOAuth }), signInWithOAuth };
};
const back = async (created: string) => {
  const session = { user: { id: '7', created_at: created, last_sign_in_at: '2027-01-02T10:00:01Z' } };
  const eq = vi.fn<() => object>(() => ({ throwOnError: async () => ({}) }));
  const update = vi.fn<(values: object) => object>(() => ({ eq }));
  const client = {
    from: () => ({ update }),
    auth: {
      exchangeCodeForSession: async () => ({ data: { session } }),
      updateUser: async () => ({ error: null }),
    },
  } as unknown as SupabaseClient;
  return { result: await finishSignIn(client, new URL('https://x.test/auth.html?code=abc')), update };
};

describe('Google', () => {
  it('vuelve a la misma página que el enlace y deja elegir la cuenta', async () => {
    const { client, signInWithOAuth } = going();
    expect(await startGoogle(client, 'en')).toBe('https://g.test');
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'chrome-extension://nylo/auth.html',
        skipBrowserRedirect: true,
        queryParams: { prompt: 'select_account' },
      },
    });
  });

  it('una cuenta nueva conserva el inglés; una que ya existía, su idioma', async () => {
    await startGoogle(going().client, 'en');
    const fresh = await back('2027-01-02T10:00:00Z');
    expect(fresh.result).toBe('entered');
    expect(fresh.update).toHaveBeenCalledWith({ language: 'en' });
    await startGoogle(going().client, 'en');
    expect((await back('2026-12-01T10:00:00Z')).update).not.toHaveBeenCalled();
  });

  it('T-AUTH-03: si se cancela, lo dice y no habla de un enlace', async () => {
    await startGoogle(going().client, 'es');
    const cancelled = 'https://x.test/auth.html?error=access_denied';
    expect(await finish(cancelled, null, null).result).toBe('googleFailed');
    expect(await finish(cancelled, null, null).result).toBe('badLink');
  });

  it('si no se pudo ir, no queda nada a medias', async () => {
    expect(await startGoogle(going({}).client, 'es')).toBeNull();
    expect(saved.size).toBe(0);
  });
});

describe('restoreSession', () => {
  it('sin sesión guardada no hay nada que avisar', async () => {
    expect(await restore(null)).toEqual({ session: null, problem: null });
  });

  it('no espera sin fin al servidor', async () => {
    vi.useFakeTimers();
    saved.set('sesion', '{}');
    const client = clientWith({ getSession: () => new Promise(() => {}) });
    const restored = restoreSession(client, 'sesion');
    await vi.advanceTimersByTimeAsync(8_000);
    expect(await restored).toEqual({ session: null, problem: 'offline' });
  });

  it('distingue la sesión caducada de la falta de conexión', async () => {
    saved.set('sesion', '{}');
    expect(await restore({})).toEqual({ session: {}, problem: null });
    expect(await restore(null)).toEqual({ session: null, problem: 'offline' });
    expect(await restore(null, () => saved.delete('sesion'))).toEqual({ session: null, problem: 'expired' });
  });
});
