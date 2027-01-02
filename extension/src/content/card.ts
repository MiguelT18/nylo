import { formatMoney, getPlanLimits, type AlertRule, type IntervalHours, type Locale, type PlanTier, type Reading } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import type { SaveReply } from '../lib/messages.ts';
import { h, icon } from './dom.ts';
import type { Target } from './reading.ts';

export interface Draft {
  title: string;
  rule: AlertRule;
  intervalHours: IntervalHours;
}

interface Props {
  t: Translate;
  language: Locale;
  plan: PlanTier;
  target: Target;
  /** Cambia el dato de un producto que ya se vigila: conserva nombre y frecuencia. */
  isReplacing: boolean;
  isStruck: boolean;
  title: string;
  onSave: (draft: Draft) => Promise<SaveReply>;
  onAnother: (title: string) => void;
  onClose: () => void;
}

export function describe(t: Translate, language: Locale, reading: Reading): string {
  if (reading.kind === 'price') return formatMoney(reading.amount, reading.currency, language);
  return reading.kind === 'stock' ? t(`stock.${reading.state}`) : '';
}

function options<Value extends string | number>(legend: string, name: string, chosen: Value, values: [Value, string][]) {
  return h(
    'fieldset',
    {},
    h('legend', {}, legend),
    h(
      'div',
      { class: 'options' },
      ...values.map(([value, label]) =>
        h('label', {}, h('input', { type: 'radio', name, value: String(value), checked: value === chosen }), h('span', {}, label)),
      ),
    ),
  );
}

/** La etiqueta con lo que se va a vigilar: se revisa antes de guardar. */
export function createCard(props: Props): HTMLElement {
  const { t, language, plan, target, isReplacing, isStruck, onSave, onAnother, onClose } = props;
  const { reading, text } = target;
  const isPrice = reading.kind === 'price';
  const value = describe(t, language, reading);
  const [fastest, ...slower] = getPlanLimits(plan).allowedIntervals;

  const heading = h('h2', { id: 'value', tabindex: '-1' }, value);
  const problem = h('p', { class: 'problem', role: 'alert' });
  const name = h('input', { id: 'name', value: props.title, maxlength: '200', autocomplete: 'off' });
  const save = h('button', { class: 'button' }, t(isReplacing ? 'monitors.selector.replace' : isPrice ? 'monitors.selector.watchPrice' : 'monitors.selector.watchStock'));
  const another = h('button', { class: 'link', type: 'button' }, t('monitors.selector.another'));
  another.addEventListener('click', () => onAnother(name.value));

  const form = h(
    'form',
    { novalidate: true },
    !isReplacing && h('div', { class: 'field' }, h('label', { for: 'name' }, t('monitors.titleLabel')), name),
    isPrice &&
      options<AlertRule>(t('monitors.selector.alert'), 'rule', 'PRICE_DROP', [
        ['PRICE_DROP', t('monitors.selector.alert.PRICE_DROP')],
        ['ANY', t('monitors.selector.alert.ANY')],
      ]),
    !isReplacing &&
      slower.length > 0 &&
      options<IntervalHours>(
        t('monitors.selector.interval'),
        'interval',
        fastest,
        [fastest, ...slower].map((hours) => [hours, t('monitors.selector.hours', { hours })]),
      ),
    problem,
    save,
    another,
  );

  const fail = (message: string) => problem.replaceChildren(icon('alert'), message);

  const card = h(
    'section',
    { class: 'card', role: 'dialog', 'aria-labelledby': 'value' },
    heading,
    // Solo si la tienda lo escribe de otra forma: repetirlo no dice nada.
    text.replace(/\s+/g, ' ') !== value.replace(/\s+/g, ' ') &&
      h('p', { class: 'raw' }, t('monitors.selector.inStore', { text: text.replace(/\s+/g, ' ') })),
    isStruck && h('p', { class: 'warning' }, icon('alert'), t('monitors.selector.struck')),
    form,
  );

  let isSaving = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isSaving) return;
    const title = name.value.trim();
    if (!title && !isReplacing) {
      fail(t('monitors.titleRequired'));
      name.focus();
      return;
    }
    const data = new FormData(form);
    const label = save.textContent ?? '';
    isSaving = true;
    problem.replaceChildren();
    save.textContent = t('monitors.selector.saving');
    save.setAttribute('aria-disabled', 'true');
    void onSave({
      title,
      rule: isPrice ? (data.get('rule') as AlertRule) : 'STOCK',
      intervalHours: (Number(data.get('interval')) || fastest) as IntervalHours,
    }).then((error) => {
      isSaving = false;
      if (error) {
        save.textContent = label;
        save.removeAttribute('aria-disabled');
        fail(t(error));
        return;
      }
      const close = h('button', { class: 'button', type: 'button' }, t('monitors.selector.close'));
      close.addEventListener('click', onClose);
      const done = h('p', { class: 'done', role: 'status' }, icon('ok'), t(isReplacing ? 'monitors.selector.replaced' : 'monitors.selector.saved'));
      card.replaceChildren(heading, title && !isReplacing ? h('p', { class: 'raw' }, title) : '', done, close);
      close.focus();
    });
  });

  return card;
}
