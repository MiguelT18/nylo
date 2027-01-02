import type { AlertRule, IntervalHours, Locale, PlanTier } from '@nylo/shared';
import type { Key } from '../i18n/index.ts';

/** Del popup a la página: empezar a elegir. */
export interface PickRequest {
  type: 'nylo:pick';
  language: Locale;
  plan: PlanTier;
  /** El monitor al que se le cambia el dato; `null` para uno nuevo. */
  monitorId: string | null;
}

export type PickReply = 'picking' | 'shopify';

/** Lo que eligió la persona. */
export interface Choice {
  url: string;
  selector: string;
  value: string;
  title: string;
  rule: AlertRule;
  intervalHours: IntervalHours;
  monitorId: string | null;
}

/** De la página al service worker, que tiene la sesión. */
export interface SaveRequest {
  type: 'nylo:save';
  choice: Choice;
}

/** El texto del problema, o `null` si se guardó. */
export type SaveReply = Key | null;
