import type { Locale, PlanTier } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Account {
  email: string;
  plan: PlanTier;
  language: Locale;
  activeMonitors: number;
}

/** RLS solo deja ver la cuenta y los monitores de la sesión. */
export async function loadAccount(client: SupabaseClient): Promise<Account> {
  const [user, monitors] = await Promise.all([
    client
      .from('users')
      .select('email, plan:plan_tier, language')
      .single<Pick<Account, 'email' | 'plan' | 'language'>>()
      .throwOnError(),
    // Con una fila y no solo el recuento: sin cuerpo, un rechazo no dice que la sesión caducó.
    client.from('monitors').select('id', { count: 'exact' }).eq('status', 'ACTIVE').limit(1).throwOnError(),
  ]);
  return { ...user.data, activeMonitors: monitors.count ?? 0 };
}

/** En la cuenta manda `users.language`; Auth guarda su copia para el correo de acceso. */
export async function saveAccountLanguage(client: SupabaseClient, id: string, language: Locale): Promise<void> {
  await client.from('users').update({ language }).eq('id', id).throwOnError();
  const { error } = await client.auth.updateUser({ data: { language } });
  if (error) throw error;
}
