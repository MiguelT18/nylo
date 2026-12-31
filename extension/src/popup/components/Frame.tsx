import type { Locale } from '@nylo/shared';
import { useEffect, type ReactNode } from 'react';
import logo from '../../assets/logos/nylo-logo-auto.svg';
import type { Translate } from '../../i18n/index.ts';
import { LanguageSwitch } from './LanguageSwitch.tsx';

interface Props {
  t: Translate;
  language: Locale;
  onLanguage: (language: Locale) => void;
  children: ReactNode;
}

export function Frame({ t, language, onLanguage, children }: Props) {
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <div className="shell">
      <header className="bar">
        <img className="logo" src={logo} alt={t('app.name')} width={1319} height={436} />
        <LanguageSwitch t={t} language={language} onChange={onLanguage} />
      </header>
      <main>{children}</main>
    </div>
  );
}
