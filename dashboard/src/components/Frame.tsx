import type { Locale, PlanTier } from '@nylo/shared';
import { type ReactNode, useEffect } from 'react';
import logo from '../assets/logos/nylo-logo-auto.svg';
import type { Translate } from '../i18n/index.ts';
import { parseRoute, PRODUCTS_PATH, usePath } from '../lib/route.ts';
import { Icon } from './Icon.tsx';
import { Link } from './Link.tsx';
import { Toaster } from './Toast.tsx';

interface Props {
  t: Translate;
  language: Locale;
  account?: { plan: PlanTier } | undefined;
  children: ReactNode;
}

export function Frame({ t, language, account, children }: Props) {
  const { page } = parseRoute(usePath());

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <div className="shell">
      <header className="bar">
        <img className="logo" src={logo} alt={t('app.name')} width={1319} height={436} />
        {account && (
          <>
            <nav aria-label={t('app.name')}>
              <Link to="/" current={page === 'monitors' ? 'page' : undefined}>
                <Icon name="bell" />
                {t('nav.news')}
              </Link>
              <Link to={PRODUCTS_PATH} current={page === 'products' ? 'page' : page === 'monitor' ? 'true' : undefined}>
                <Icon name="tag" />
                {t('nav.monitors')}
              </Link>
            </nav>
            <p className="plan">{t('list.plan', { plan: t(`plans.name.${account.plan}`) })}</p>
          </>
        )}
      </header>
      <main>{children}</main>
      <Toaster t={t} />
    </div>
  );
}
