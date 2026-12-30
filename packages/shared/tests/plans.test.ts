import { expect, it } from 'vitest';
import { getPlanLimits, PLAN_LIMITS } from '../src/index.ts';

it.each([null, undefined, '', 'pro', 'ENTERPRISE', 'toString'])('trata el plan %j como FREE', (plan) => {
  expect(getPlanLimits(plan)).toBe(PLAN_LIMITS.FREE);
});

it('devuelve los límites de los planes de pago', () => {
  expect(getPlanLimits('PRO')).toBe(PLAN_LIMITS.PRO);
  expect(getPlanLimits('AGENCY')).toBe(PLAN_LIMITS.AGENCY);
});
