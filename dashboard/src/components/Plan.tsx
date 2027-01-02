import type { PlanTier } from '@nylo/shared';
import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';

const ICONS = { FREE: 'sprout', PRO: 'bolt', AGENCY: 'layers' } as const;

/** Un plan desconocido se trata como FREE. */
export const tierOf = (plan: string): PlanTier => (plan === 'PRO' || plan === 'AGENCY' ? plan : 'FREE');

/** El nombre de un plan, con su color y su icono. */
export const Plan = ({ tier, children }: { tier: PlanTier; children: ReactNode }) => (
  <span className={`plan plan-${tier}`}>
    <Icon name={ICONS[tier]} />
    {children}
  </span>
);
