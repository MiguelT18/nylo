import type { Account } from '@nylo/session';
import { getPlanLimits, type Locale } from '@nylo/shared';
import { Icon, type IconName } from '../components/Icon.tsx';
import { LanguageSwitch } from '../components/LanguageSwitch.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import { Plan, tierOf } from '../components/Plan.tsx';
import { toast } from '../components/Toast.tsx';
import type { Translate } from '../i18n/index.ts';
import { useTheme } from '../lib/theme.ts';

interface Props {
  t: Translate;
  language: Locale;
  account: Account;
  onLanguage: (language: Locale) => void;
  onSignOut: () => Promise<void>;
}

const THEMES = [
  ['system', 'screen'],
  ['light', 'sun'],
  ['dark', 'moon'],
] as const;

/** Con quién se entró, qué da el plan y cómo se ve el panel. */
export function Settings({ t, language, account, onLanguage, onSignOut }: Props) {
  const { choice, choose } = useTheme();
  const tier = tierOf(account.plan);
  const limits = getPlanLimits(tier);
  const used = account.activeMonitors;
  const facts: [IconName, string, string][] = [
    ['refresh', t('account.checks'), t('account.everyHours', { hours: limits.allowedIntervals[0] })],
    ['history', t('account.history'), limits.historyDays === null ? t('account.historyAll') : t('account.days', { days: limits.historyDays })],
    ['bell', t('account.alerts'), t(limits.telegram ? 'account.alertsTelegram' : 'account.alertsEmail')],
    ['download', t('account.csv'), t(limits.csvExport ? 'account.included' : 'account.notIncluded')],
  ];

  return (
    <div className="overview settings">
      <div className="intro">
        <PageTitle app={t('app.name')} text={t('nav.account')} />
        <p>{account.email}</p>
      </div>

      <section className={`ticket plan-${tier}`}>
        <h2>
          <Plan tier={tier}>{t('list.plan', { plan: t(`plans.name.${tier}`) })}</Plan>
        </h2>
        <div className="usage">
          <p>{t('account.usage', { count: used, max: limits.maxActiveMonitors })}</p>
          <div className="meter" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (used / limits.maxActiveMonitors) * 100)}%` }} />
          </div>
        </div>
        <dl>
          {facts.map(([icon, name, value]) => (
            <div key={name}>
              <Icon name={icon} />
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel">
        <h2>{t('account.personalize')}</h2>
        <div className="setting">
          <span aria-hidden="true">{t('account.theme')}</span>
          <fieldset className="switch">
            <legend className="visually-hidden">{t('account.theme')}</legend>
            {THEMES.map(([value, icon]) => (
              <label key={value} title={t(`account.theme.${value}`)}>
                <input
                  type="radio"
                  name="theme"
                  checked={(choice ?? 'system') === value}
                  aria-label={t(`account.theme.${value}`)}
                  onChange={() => choose(value === 'system' ? null : value)}
                />
                <Icon name={icon} />
              </label>
            ))}
          </fieldset>
        </div>
        <div className="setting">
          <span aria-hidden="true">{t('settings.language')}</span>
          <LanguageSwitch t={t} language={language} onChange={onLanguage} />
        </div>
      </section>

      <button className="sign-out" type="button" onClick={() => onSignOut().catch(() => toast(t('common.error'), 'error'))}>
        <Icon name="leave" />
        {t('auth.signOut')}
      </button>
    </div>
  );
}
