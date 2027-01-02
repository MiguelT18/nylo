import type { Locale, PlanTier } from '@nylo/shared';
import { useId, useRef } from 'react';
import type { Translate } from '../i18n/index.ts';
import { Icon } from './Icon.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';
import { Plan, tierOf } from './Plan.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  language: Locale;
  email: string;
  /** Falta mientras se lee la cuenta. */
  plan?: PlanTier | undefined;
  onLanguage: (language: Locale) => void;
  onSignOut: () => Promise<void>;
}

/** El plan en la cabecera; al pulsarlo, con qué correo se entró, el idioma y la salida. */
export function AccountMenu({ t, language, email, plan, onLanguage, onSignOut }: Props) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button className="who" type="button" popoverTarget={id}>
        <span className="visually-hidden">{t('nav.account')}</span>
        {plan ? (
          <Plan tier={tierOf(plan)}>{t('list.plan', { plan: t(`plans.name.${tierOf(plan)}`) })}</Plan>
        ) : (
          <Icon name="user" />
        )}
        <Icon name="open" />
      </button>
      <div ref={menu} id={id} className="menu account" popover="auto">
        <p>
          <Icon name="user" />
          <strong>{email}</strong>
        </p>
        <div>
          <span aria-hidden="true">{t('settings.language')}</span>
          <LanguageSwitch t={t} language={language} onChange={onLanguage} />
        </div>
        <button
          type="button"
          onClick={() => {
            menu.current?.hidePopover();
            onSignOut().catch(() => toast(t('common.error'), 'error'));
          }}
        >
          <span className="spot">
            <Icon name="leave" />
          </span>
          {t('auth.signOut')}
        </button>
      </div>
    </>
  );
}
