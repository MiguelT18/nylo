import { type IntervalHours, PLAN_LIMITS, type PlanTier } from '@nylo/shared';
import type { Monitor } from './monitors.ts';

export const INTERVALS: IntervalHours[] = [24, 6, 1];

const PLANS = Object.keys(PLAN_LIMITS) as PlanTier[];

/** El primer plan que permite esa frecuencia. */
export const planWith = (hours: IntervalHours) =>
  PLANS.find((plan) => PLAN_LIMITS[plan].allowedIntervals.includes(hours));

/** Qué productos cambiarían al pasar todos a `hours`, agrupados por la frecuencia que tienen: sirve para deshacerlo. */
export function previousIntervals(monitors: Monitor[], hours: IntervalHours) {
  const groups = new Map<IntervalHours, string[]>();
  for (const { id, intervalHours } of monitors) {
    if (intervalHours === hours) continue;
    groups.set(intervalHours, [...(groups.get(intervalHours) ?? []), id]);
  }
  return groups;
}
