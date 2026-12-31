import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { storage } from './storage.ts';

export const SESSION_KEY = 'nylo-session';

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
