import type { IntervalHours, PlanTier } from '../types/index.ts';

export interface PlanLimits {
  maxActiveMonitors: number;
  /** De más a menos frecuente; el primero es el mínimo del plan. */
  allowedIntervals: readonly [IntervalHours, ...IntervalHours[]];
  telegram: boolean;
  /** Días de historial visibles; `null` es todo. */
  historyDays: number | null;
  csvExport: boolean;
  maxSeats: number;
}

/** La base repite monitores, frecuencia e historial; una prueba comprueba que coinciden. */
export const PLAN_LIMITS: Readonly<Record<PlanTier, PlanLimits>> = {
  FREE: {
    maxActiveMonitors: 3,
    allowedIntervals: [24],
    telegram: false,
    historyDays: 30,
    csvExport: false,
    maxSeats: 1,
  },
  PRO: {
    maxActiveMonitors: 30,
    allowedIntervals: [6, 24],
    telegram: true,
    historyDays: null,
    csvExport: true,
    maxSeats: 1,
  },
  AGENCY: {
    maxActiveMonitors: 150,
    allowedIntervals: [1, 6, 24],
    telegram: true,
    historyDays: null,
    csvExport: true,
    maxSeats: 3,
  },
};

/** Un plan ausente o desconocido se trata como `FREE`. */
export function getPlanLimits(plan: string | null | undefined): PlanLimits {
  return plan === 'PRO' || plan === 'AGENCY' ? PLAN_LIMITS[plan] : PLAN_LIMITS.FREE;
}
