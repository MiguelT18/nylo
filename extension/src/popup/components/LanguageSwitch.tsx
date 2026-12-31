import type { Locale } from '@nylo/shared';
import type { Translate } from '../../i18n/index.ts';

const LANGUAGES = [
  ['es', 'ES'],
  ['en', 'EN'],
] as const;

interface Props {
  t: Translate;
  language: Locale;
  onChange: (language: Locale) => void;
}

export function LanguageSwitch({ t, language, onChange }: Props) {
  return (
    <fieldset className="switch">
      <legend className="visually-hidden">{t('settings.language')}</legend>
      {LANGUAGES.map(([value, label]) => (
        <label key={value} title={t(`settings.language.${value}`)}>
          <input
            type="radio"
            name="language"
            value={value}
            checked={language === value}
            aria-label={t(`settings.language.${value}`)}
            onChange={() => onChange(value)}
          />
          <span aria-hidden="true">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
