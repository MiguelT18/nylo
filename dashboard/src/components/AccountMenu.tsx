import type { Locale, PlanTier } from '@nylo/shared';
import { type CSSProperties, type ReactNode, useId, useRef } from 'react';
import { ACCOUNT_PATH, parseRoute, usePath } from '../lib/route.ts';
import { Link } from './Link.tsx';
import type { Translate } from '../i18n/index.ts';
import { useTheme } from '../lib/theme.ts';
import { Icon } from './Icon.tsx';
import { Plan, tierOf } from './Plan.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  language: Locale;
  /** Falta mientras se lee la cuenta. */
  plan?: PlanTier | undefined;
  onLanguage: (language: Locale) => void;
  onSignOut: () => Promise<void>;
}

/** El orden de subida de cada burbuja, empezando por la más cercana al botón. */
const Bubble = ({ order, children }: { order: number; children: ReactNode }) => (
  <li style={{ '--order': order } as CSSProperties}>{children}</li>
);

/** El plan en la cabecera y un botón fijo en la esquina: de él suben la cuenta, el tema, el idioma y la salida. */
export function AccountMenu({ t, language, plan, onLanguage, onSignOut }: Props) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const { page } = parseRoute(usePath());
  const here = page === 'account' ? 'page' : undefined;
  const { shown: theme, toggle: toggleTheme } = useTheme();
  const other: Locale = language === 'es' ? 'en' : 'es';
  const themeLabel = t(theme === 'dark' ? 'settings.theme.light' : 'settings.theme.dark');
  const languageLabel = t(`settings.language.to.${other}`);

  return (
    <>
      {plan && (
        <Link to={ACCOUNT_PATH} className={`badge plan-${tierOf(plan)}`} current={here}>
          <Plan tier={tierOf(plan)}>{t('list.plan', { plan: t(`plans.name.${tierOf(plan)}`) })}</Plan>
          <Icon name="next" />
        </Link>
      )}
      <button className="orb" type="button" popoverTarget={id} aria-label={t('nav.account')} title={t('nav.account')}>
        <Icon name="bubbles" />
        <Icon name="close" />
      </button>
      <div ref={menu} id={id} className="bubbles" popover="auto">
        <ul>
          <Bubble order={3}>
            <Link to={ACCOUNT_PATH} className="bubble" current={here} label={t('nav.account')} onPick={() => menu.current?.hidePopover()}>
              <Icon name="user" />
            </Link>
          </Bubble>
          <Bubble order={2}>
            <button className="bubble" type="button" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
          </Bubble>
          <Bubble order={1}>
            <button
              className="bubble"
              type="button"
              onClick={() => onLanguage(other)}
              aria-label={languageLabel}
              title={languageLabel}
            >
              <Icon name="globe" />
              <span className="code" aria-hidden="true">
                {language.toUpperCase()}
              </span>
            </button>
          </Bubble>
          <Bubble order={0}>
            <button
              className="bubble leave"
              type="button"
              aria-label={t('auth.signOut')}
              title={t('auth.signOut')}
              onClick={() => {
                menu.current?.hidePopover();
                onSignOut().catch(() => toast(t('common.error'), 'error'));
              }}
            >
              <Icon name="leave" />
            </button>
          </Bubble>
        </ul>
      </div>
    </>
  );
}
