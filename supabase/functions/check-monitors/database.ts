import type { SupabaseClient } from '@supabase/supabase-js';
import type { AlertRule } from '../../../packages/shared/src/index.ts';

/** Un monitor reservado para leerlo. */
export interface Claimed {
  id: string;
  user_id: string;
  url: string;
  title: string;
  is_shopify: boolean;
  css_selector: string | null;
  alert_rule: AlertRule;
  last_value: string;
  attempted_at: string;
}

export interface Recipient {
  email: string;
  language: string;
  plan_tier: string;
  telegram_chat_id: string | null;
}

export interface Database {
  claimDue(limit: number): Promise<Claimed[]>;
  /** `wait`: se intentó hace menos de un minuto. `null`: no existe, es de otra cuenta o está en pausa. */
  claimOne(id: string, userId: string): Promise<Claimed | 'wait' | null>;
  /** En qué estado queda, o `null` si la lectura ya no vale. */
  saveReading(monitor: Claimed, value: string | null): Promise<'ACTIVE' | 'PAUSED' | null>;
  /** Si hay que avisar, o `null` si el intento ya no vale. */
  saveFailure(monitor: Claimed, final: boolean, manual: boolean): Promise<boolean | null>;
  recipient(userId: string): Promise<Recipient | null>;
}

/** Con la clave de servicio: cada consulta dice de quién es lo que toca. */
export const databaseFor = (client: SupabaseClient): Database => ({
  async claimDue(limit) {
    const { data } = await client.rpc('claim_due_monitors', { p_limit: limit }).throwOnError();
    return data as Claimed[];
  },
  async claimOne(id, userId) {
    const { data, error } = await client.rpc('claim_monitor', { p_monitor_id: id, p_user_id: userId });
    if (error?.message === 'MONITOR_NOT_FOUND') return null;
    if (error) throw error;
    return (data as Claimed[])[0] ?? 'wait';
  },
  async saveReading({ id, attempted_at, css_selector, last_value }, value) {
    const { data } = await client
      .rpc('save_reading', {
        p_monitor_id: id,
        p_attempted_at: attempted_at,
        p_css_selector: css_selector,
        p_previous: last_value,
        p_value: value,
      })
      .throwOnError();
    return data as 'ACTIVE' | 'PAUSED' | null;
  },
  async saveFailure({ id, attempted_at }, final, manual) {
    const { data } = await client
      .rpc('save_failure', { p_monitor_id: id, p_attempted_at: attempted_at, p_final: final, p_manual: manual })
      .throwOnError();
    return data as boolean | null;
  },
  async recipient(userId) {
    const { data } = await client
      .from('users')
      .select('email, language, plan_tier, telegram_chat_id')
      .eq('id', userId)
      .maybeSingle<Recipient>()
      .throwOnError();
    return data;
  },
});
