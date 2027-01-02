// Solo nombres que no necesitan escape y que no parecen generados al compilar.
const NAME = /^[a-z][a-z_-]*(?:\d{1,2}(?!\d)[a-z_-]*)*$/i;
const GENERATED = /^(?:css|sc|jss|jsx|emotion|svelte|astro|ng|radix|react)-|_(?=[a-z]*[A-Z\d])[A-Za-z\d]{5,}$|[a-z][A-Z][a-z]?[A-Z]|-[a-z]*\d[a-z]+\d|\d[a-z]+\d/;
// Cambian con el propio dato: al agotarse, `in-stock` deja de existir.
const STATE =
  /(?:^|[-_])(?:is|has|active|selected|checked|current|open|closed|hover|focus(?:ed)?|visible|hidden|show|shown|loading|loaded|lazy|disabled|enabled|sales?|discount(?:ed)?|reduced|promo|offer|in-?stock|out-?of-?stock|(?:un)?available|sold-?out|agotado|disponible)(?:[-_]|$)/i;
const MEANINGFUL = /price|precio|prix|preis|prezzo|preco|amount|stock|avail|dispon|buy|product|sku/i;
const ATTRIBUTES = ['itemprop', 'data-testid', 'data-test-id', 'data-test', 'data-qa', 'data-cy', 'data-hook', 'data-role', 'data-price-type', 'name'];

const isStable = (name: string) => name.length <= 40 && NAME.test(name) && !GENERATED.test(name) && !STATE.test(name);

/** Formas de nombrar un elemento por lo que es, de la más estable a la menos. */
function names(element: Element): string[] {
  const tag = element.localName;
  const found: string[] = [];
  if (isStable(element.id)) found.push(`#${element.id}`);
  for (const attribute of ATTRIBUTES) {
    const value = element.getAttribute(attribute);
    if (value && isStable(value)) found.push(`${tag}[${attribute}="${value}"]`);
  }
  const classes = [...element.classList].filter(isStable);
  const useful = [...classes.filter((name) => MEANINGFUL.test(name)), ...classes.filter((name) => !MEANINGFUL.test(name))];
  if (useful[0]) found.push(`${tag}.${useful[0]}`);
  if (useful[1]) found.push(`${tag}.${useful.slice(0, 3).join('.')}`);
  return found;
}

/** `span:nth-of-type(2)`; sin número si es el único de su clase. */
function position(element: Element): string {
  const siblings = [...(element.parentElement?.children ?? [])].filter(({ localName }) => localName === element.localName);
  return siblings.length < 2 ? element.localName : `${element.localName}:nth-of-type(${siblings.indexOf(element) + 1})`;
}

/**
 * Selector que señala solo a este elemento. Prefiere `id`, atributos y clases con
 * sentido; la posición es el último recurso, porque se rompe con cualquier cambio.
 */
export function buildSelector(element: Element): string | null {
  const isOnly = (selector: string) => {
    const matches = element.ownerDocument.querySelectorAll(selector);
    return matches.length === 1 && matches[0] === element;
  };

  // De dentro afuera: el elemento solo, dentro de un antecesor con nombre, o
  // por su posición a partir de uno que sea único.
  const own = names(element);
  const direct = own.find(isOnly);
  if (direct) return direct;

  let path = position(element);
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    for (const anchor of names(parent)) {
      const named = own.map((name) => `${anchor} ${name}`).find(isOnly);
      if (named) return named;
      if (isOnly(`${anchor} > ${path}`)) return `${anchor} > ${path}`;
    }
    path = `${position(parent)} > ${path}`;
  }
  return isOnly(path) ? path : null;
}
