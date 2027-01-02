import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { storage } from './storage.ts';

export const SESSION_KEY = 'nylo-session';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** `null` si la extensión se compiló sin las variables de Supabase. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        // auth.html canjea el código a mano: el popup nunca lo recibe en su dirección.
        auth: { flowType: 'pkce', storage, storageKey: SESSION_KEY, detectSessionInUrl: false },
      })
    : null;

/** El botón solo sale si el proyecto de Supabase tiene Google activado. */
export const hasGoogle = import.meta.env.VITE_GOOGLE_SIGN_IN === 'true';
