import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, expect, it, vi } from 'vitest';
import { sendMagicLink } from '../src/lib/auth.ts';

afterEach(() => vi.unstubAllGlobals());

it('el enlace vuelve al panel, desde cualquier página', async () => {
  vi.stubGlobal('location', new URL('https://panel.test/monitors/1?x=1'));
  vi.stubGlobal('localStorage', { setItem: () => undefined, removeItem: () => undefined });
  const signInWithOtp = vi.fn<() => Promise<unknown>>(async () => ({ error: null }));
  const client = { auth: { signInWithOtp } } as unknown as SupabaseClient;
  expect(await sendMagicLink(client, 'ana@tienda.com', 'es')).toBeNull();
  expect(signInWithOtp).toHaveBeenCalledWith({
    email: 'ana@tienda.com',
    options: { emailRedirectTo: 'https://panel.test/auth/callback', data: { language: 'es' } },
  });
});
