import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SESSION_KEY, storage } from './storage.ts';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** `null` si el panel se compiló sin las variables de Supabase. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        // El código se canjea a mano en /auth/callback, como en la extensión.
        auth: { flowType: 'pkce', storage, storageKey: SESSION_KEY, detectSessionInUrl: false },
      })
    : null;

/** El botón solo sale si el proyecto de Supabase tiene Google activado. */
export const hasGoogle = import.meta.env.VITE_GOOGLE_SIGN_IN === 'true';
