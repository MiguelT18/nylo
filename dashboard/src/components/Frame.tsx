import { getPlanLimits, type Locale, type PlanTier } from '@nylo/shared';
import { type ReactNode, useEffect } from 'react';
import logo from '../assets/logos/nylo-logo-auto.svg';
import type { Translate } from '../i18n/index.ts';

interface Props {
  t: Translate;
  language: Locale;
  account?: { plan: PlanTier; activeMonitors: number } | undefined;
  children: ReactNode;
}

export function Frame({ t, language, account, children }: Props) {
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <div className="shell">
      <header className="bar">
        <img className="logo" src={logo} alt={t('app.name')} width={1319} height={436} />
        {account && (
          <p>
            <strong>
              {t('list.usage', { count: account.activeMonitors, max: getPlanLimits(account.plan).maxActiveMonitors })}
            </strong>
            {t('list.plan', { plan: t(`plans.name.${account.plan}`) })}
          </p>
        )}
      </header>
      <main>{children}</main>
    </div>
  );
}
