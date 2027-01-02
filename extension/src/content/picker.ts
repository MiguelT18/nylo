import type { Locale, PlanTier } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import { describe } from '../lib/format.ts';
import type { Choice, SaveReply } from '../lib/messages.ts';
import { createCard } from './card.ts';
import { h, icon } from './dom.ts';
import css from './picker.css?inline';
import { guessTitle, readElement, resolveTarget, type Target } from './reading.ts';
import { buildSelector } from './selector.ts';

interface Options {
  t: Translate;
  language: Locale;
  plan: PlanTier;
  monitorId: string | null;
  save: (choice: Choice) => Promise<SaveReply>;
}

const MAX_SUGGESTIONS = 60;
const LABEL_GAP = 22;

const isStruck = (element: Element) => {
  for (let node: Element | null = element, level = 0; node && level < 3; node = node.parentElement, level += 1) {
    if (getComputedStyle(node).textDecorationLine.includes('line-through')) return true;
  }
  return false;
};

/** Lo que se entiende en la página, para recorrerlo con el teclado. */
function findSuggestions(): Target[] {
  const found = new Map<Element, Target>();
  for (const element of document.body.querySelectorAll('*')) {
    if (found.size >= MAX_SUGGESTIONS) break;
    if (element.childElementCount > 5 || (element.textContent ?? '').length > 80) continue;
    const own = readElement(element);
    // Un número suelto puede ser cualquier cosa: solo se propone con su moneda.
    if (own.reading.kind === 'unknown' || (own.reading.kind === 'price' && !own.reading.currency)) continue;
    if (!element.checkVisibility({ visibilityProperty: true }) || isStruck(element)) continue;
    const target = resolveTarget(element);
    if (!target.doubt) found.set(target.element, target);
  }
  return [...found.values()];
}

/**
 * Deja elegir un dato de la página. Una capa transparente recibe el ratón, así la
 * tienda no nota nada: no se pulsa ningún enlace ni botón suyo. Devuelve cómo
 * cerrarlo. No guarda nada hasta que la persona confirma.
 */
export function openPicker({ t, language, plan, monitorId, save }: Options): () => void {
  const host = h('nylo-selector' as 'div', { lang: language, popover: 'manual' });
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];

  const shield = h('div', { class: 'shield' });
  const frame = h('div', { class: 'frame', hidden: true });
  const label = h('div', { class: 'label', hidden: true });
  const cancel = h('button', { class: 'cancel', type: 'button' }, t('monitors.selector.cancel'), h('kbd', {}, 'Esc'));
  const bar = h(
    'section',
    { class: 'bar', 'aria-labelledby': 'hint' },
    h('div', {}, h('h2', { id: 'hint', tabindex: '-1' }, t('monitors.selector.hint')), h('p', {}, t('monitors.selector.keys'))),
    cancel,
  );
  const live = h('output', { class: 'visually-hidden' });
  root.append(shield, frame, label, bar, live);

  const controller = new AbortController();
  const { signal } = controller;
  const previousFocus = document.activeElement;
  let target: Target | null = null;
  let card: HTMLElement | null = null;
  let suggestions: Target[] | null = null;
  let title = guessTitle(document);

  const close = () => {
    controller.abort();
    host.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
  };

  /** Coloca el marco y su etiqueta; la etiqueta cuelga debajo o, sin sitio, encima. */
  const place = () => {
    if (!target) return;
    const box = target.element.getBoundingClientRect();
    frame.style.translate = `${box.left - 6}px ${box.top - 6}px`;
    frame.style.width = `${box.width + 12}px`;
    frame.style.height = `${box.height + 12}px`;
    if (card) return;
    const { offsetWidth: width, offsetHeight: height } = label;
    const isBelow = box.bottom + LABEL_GAP + height < innerHeight - bar.offsetHeight - 24;
    const center = Math.min(Math.max(box.left + box.width / 2, width / 2 + 8), innerWidth - width / 2 - 8);
    label.classList.toggle('above', !isBelow);
    label.style.translate = `${center - width / 2}px ${isBelow ? box.bottom + LABEL_GAP : Math.max(8, box.top - LABEL_GAP - height)}px`;
  };

  const show = (next: Target | null) => {
    if (next?.element !== target?.element) {
      const isKnown = next !== null && next.doubt === null;
      const text = next ? (next.doubt ? t(next.doubt) : describe(t, language, next.reading)) : '';
      frame.hidden = label.hidden = next === null;
      frame.classList.toggle('known', isKnown);
      label.classList.toggle('known', isKnown);
      label.classList.remove('refused');
      label.replaceChildren(icon(isKnown ? 'ok' : 'doubt'), h('span', {}, text));
    }
    target = next;
    place();
  };

  const startPicking = () => {
    card?.remove();
    card = null;
    shield.hidden = bar.hidden = false;
    show(null);
    root.querySelector<HTMLElement>('#hint')?.focus({ preventScroll: true });
  };

  const choose = () => {
    if (!target) return;
    const { element, text, reading, doubt } = target;
    const selector = doubt ? null : buildSelector(element);
    if (selector === null) {
      // Otra vez desde cero, para que la sacudida se repita en cada intento.
      label.classList.remove('refused');
      void label.offsetWidth;
      label.classList.add('refused');
      live.textContent = t(doubt ?? 'selector.unclear');
      return;
    }
    const url = location.href;
    shield.hidden = bar.hidden = label.hidden = true;
    card = createCard({
      t,
      language,
      plan,
      target: { element, text, reading, doubt },
      isReplacing: monitorId !== null,
      isStruck: isStruck(element),
      title,
      onSave: (draft) => save({ ...draft, url, selector, value: text, monitorId }),
      onAnother: (written) => {
        title = written;
        startPicking();
      },
      onClose: close,
    });
    root.append(card);
    card.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };

  /** El siguiente dato que se entiende; empieza por el que sigue al título. */
  const step = (direction: 1 | -1) => {
    suggestions ??= findSuggestions();
    const shown = suggestions.filter(({ element }) => element.isConnected);
    if (shown.length === 0) return;
    const current = shown.findIndex(({ element }) => element === target?.element);
    const heading = document.querySelector('h1');
    const first = shown.findIndex(
      ({ element }) => heading && heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const next = shown.at(current === -1 ? Math.max(first, 0) : (current + direction) % shown.length);
    if (!next) return;
    next.element.scrollIntoView({ block: 'center', behavior: 'instant' });
    show(next);
    live.textContent = describe(t, language, next.reading);
  };

  // Los avisos sintéticos de la página no eligen ni confirman nada.
  shield.addEventListener(
    'pointermove',
    ({ clientX, clientY, isTrusted }) => {
      if (!isTrusted) return;
      const under = document.elementsFromPoint(clientX, clientY).find((element) => element !== host);
      show(under && under !== document.body && under !== document.documentElement ? resolveTarget(under) : null);
    },
    { signal },
  );
  shield.addEventListener('click', ({ isTrusted }) => isTrusted && choose(), { signal });
  cancel.addEventListener('click', close, { signal });

  const KEYS: Record<string, (event: KeyboardEvent) => void> = {
    Tab: ({ shiftKey }) => step(shiftKey ? -1 : 1),
    ArrowDown: () => step(1),
    ArrowUp: () => step(-1),
    Enter: choose,
  };
  addEventListener(
    'keydown',
    (event) => {
      if (!event.isTrusted) return;
      const act = event.key === 'Escape' ? close : card ? undefined : KEYS[event.key];
      if (!act) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      act(event);
    },
    { capture: true, signal },
  );
  // Lo que se escribe en el nombre no dispara los atajos de la tienda.
  for (const type of ['keydown', 'keyup', 'keypress', 'input', 'paste']) {
    host.addEventListener(type, (event) => event.stopPropagation(), { signal });
  }
  addEventListener('scroll', place, { capture: true, passive: true, signal });
  addEventListener('resize', place, { passive: true, signal });

  document.documentElement.append(host);
  host.showPopover();
  startPicking();
  return close;
}
