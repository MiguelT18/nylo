import { type AlertRule, type Reading, readValue, toPageUrl } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Choice, SaveReply } from './messages.ts';

export interface WatchedHere {
  id: string;
  title: string;
  status: 'ACTIVE' | 'PAUSED' | 'ERROR';
  reading: Reading;
  lastCheckedAt: string | null;
}

/** Lo que ya se vigila en esta página; RLS solo deja ver lo propio. */
export async function loadWatched(client: SupabaseClient, url: string): Promise<WatchedHere[]> {
  const { data } = await client
    .from('monitors')
    .select('id, title, status, rule:alert_rule, value:last_value, lastCheckedAt:last_checked_at')
    .eq('url', url)
    .eq('is_shopify', false)
    .order('created_at')
    .overrideTypes<(Omit<WatchedHere, 'reading'> & { rule: AlertRule; value: string })[], { merge: false }>()
    .throwOnError();
  return data.map(({ rule, value, ...rest }) => ({ ...rest, reading: readValue(rule, value) }));
}

const KNOWN = [
  'PLAN_LIMIT_REACHED',
  'PLAN_INTERVAL_NOT_ALLOWED',
  'INVALID_URL',
  'EXTRACTION_FAILED',
  'MONITOR_NOT_FOUND',
] as const;

function explain({ message, code }: { message: string; code?: string }): SaveReply {
  if (code === '23505') return 'errors.DUPLICATE_MONITOR';
  if (message === 'UNAUTHORIZED' || code === '42501' || code?.startsWith('PGRST3')) return 'errors.SIGNED_OUT';
  const known = KNOWN.find((name) => name === message);
  return known ? `errors.${known}` : 'errors.NOT_SAVED';
}

/** Da de alta el monitor o cambia el dato de uno que ya existe. */
export async function saveChoice(client: SupabaseClient, choice: Choice): Promise<SaveReply> {
  const url = toPageUrl(choice.url);
  if (url === null) return 'errors.INVALID_URL';

  const { data } = await client.auth.getSession();
  if (!data.session) return 'errors.SIGNED_OUT';

  const { error } = choice.monitorId
    ? await client.rpc('reselect_monitor', {
        p_monitor_id: choice.monitorId,
        p_css_selector: choice.selector,
        p_value: choice.value,
        p_alert_rule: choice.rule,
      })
    : await client.rpc('create_monitor', {
        p_url: url,
        p_title: choice.title,
        p_alert_rule: choice.rule,
        p_initial_value: choice.value,
        p_css_selector: choice.selector,
        p_interval_hours: choice.intervalHours,
      });
  return error ? explain(error) : null;
}
