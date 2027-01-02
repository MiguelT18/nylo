import { type AlertRule, formatMoney, type Locale, readValue } from '../../../../packages/shared/src/index.ts';
import en from '../i18n/en.json' with { type: 'json' };
import es from '../i18n/es.json' with { type: 'json' };

type Key = keyof typeof es;

const TEXTS: Record<Locale, Record<Key, string>> = { es, en };
const RULES = { ANY: 'monitors.rule.any', PRICE_DROP: 'monitors.rule.priceDrop', STOCK: 'monitors.rule.stock' } as const;

export interface Message {
  subject: string;
  text: string;
  html: string;
}

export interface Notice {
  title: string;
  url: string;
  rule: AlertRule;
  /** El último valor bueno. */
  previous: string;
  /** El valor nuevo; `null` si el aviso es que ya no se puede leer. */
  next: string | null;
  /** No se puede leer porque la tienda no deja a los robots. */
  blocked: boolean;
  at: Date;
  /** El producto en el panel; sin él, no se enlaza. */
  panelUrl: string | null;
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

// El nombre y el valor salen de páginas ajenas.
const escape = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Como en el panel: el precio en el formato del idioma y, si no se entiende, lo que dice la tienda. */
function show(rule: AlertRule, raw: string, language: Locale): string {
  const reading = readValue(rule, raw);
  if (reading.kind === 'price') return formatMoney(reading.amount, reading.currency, language);
  return reading.kind === 'stock' ? TEXTS[language][`stock.${reading.state}`] : oneLine(raw);
}

const button = (url: string, label: string) =>
  `<a href="${escape(url)}" style="display: inline-block; padding: 14px 24px; border-radius: 12px; background: #ff8a5c; color: #1b1620; font-size: 16px; font-weight: 700; text-decoration: none">${escape(label)}</a>`;

export function buildMessage({ title: rawTitle, url, rule, previous, next, blocked, at, panelUrl }: Notice, language: Locale): Message {
  const texts = TEXTS[language];
  const title = oneLine(rawTitle);
  const before = show(rule, previous, language);
  const after = next === null ? null : show(rule, next, language);
  const failure = texts[blocked ? 'failure.blocked' : 'failure.body'];
  const ruleName = texts[RULES[rule]];
  const date = `${new Intl.DateTimeFormat(language, { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(at)} UTC`;
  const subject = texts[after === null ? 'failure.emailSubject' : 'alert.emailSubject'].replace('{title}', () => title);

  const lines =
    after === null
      ? [failure, '', `${texts['alert.product']}: ${title}`, `${texts['failure.lastValue']}: ${before}`]
      : [
          `${texts['alert.product']}: ${title}`,
          `${texts['alert.before']}: ${before}`,
          `${texts['alert.after']}: ${after}`,
          `${texts['alert.rule']}: ${ruleName}`,
        ];
  const text = [
    ...lines,
    `${texts['alert.url']}: ${url}`,
    `${texts['alert.reviewedAt']}: ${date}`,
    ...(panelUrl ? [`${texts['alert.openPanel']}: ${panelUrl}`] : []),
  ].join('\n');

  const main =
    after === null
      ? `<p style="margin: 0 0 24px; font-size: 16px; line-height: 1.5">${escape(failure)}</p>
      <p style="margin: 0 0 24px; color: #5b5263; font-size: 16px">${escape(texts['failure.lastValue'])}: ${escape(before)}</p>`
      : `<p style="margin: 0 0 4px; color: #5b5263; font-size: 16px">${escape(texts['alert.before'])}: ${escape(before)}</p>
      <p style="margin: 0 0 24px; font-size: 32px; line-height: 1.2; font-weight: 700">${escape(texts['alert.after'])}: ${escape(after)}</p>`;
  const html = `<!doctype html>
<html lang="${language}">
  <body style="margin: 0; padding: 32px 16px; background: #fff8f0; color: #1b1620; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif">
    <div style="max-width: 420px; margin: 0 auto">
      <p style="margin: 0 0 24px; font-size: 24px; font-weight: 700">Nylo</p>
      <p style="margin: 0 0 16px; font-size: 18px; line-height: 1.4; overflow-wrap: anywhere">${escape(title)}</p>
      ${main}
      <p style="margin: 0 0 24px">${button(url, texts['alert.openStore'])}</p>${
        panelUrl
          ? `
      <p style="margin: 0 0 24px; font-size: 16px"><a href="${escape(panelUrl)}" style="color: #1b1620">${escape(texts['alert.openPanel'])}</a></p>`
          : ''
      }
      <p style="margin: 0; color: #5b5263; font-size: 14px; line-height: 1.5">${escape(texts['alert.rule'])}: ${escape(ruleName)}<br>${escape(texts['alert.reviewedAt'])}: ${escape(date)}</p>
    </div>
  </body>
</html>
`;
  return { subject, text, html };
}
