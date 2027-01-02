/** Lo que viaja de una página a otra lleva `data-travels` con un nombre que no se repite en la página. */
const travellers = () => document.querySelectorAll<HTMLElement | SVGElement>('[data-travels]');
const nameOf = (element: HTMLElement | SVGElement) => element.dataset.travels ?? '';

const onScreen = (element: HTMLElement | SVGElement) => {
  const { top, bottom, width } = element.getBoundingClientRect();
  return width > 0 && bottom > 0 && top < innerHeight && element.checkVisibility({ visibilityProperty: true });
};

/** Pone nombre solo a lo que se ve y se acepta. Con una cuenta de 150 productos, nombrarlos todos la haría lenta. */
function mark(accepts: (name: string) => boolean) {
  const marked = new Set<string>();
  for (const element of travellers()) {
    const name = nameOf(element);
    const goes = !marked.has(name) && accepts(name) && onScreen(element);
    element.style.viewTransitionName = goes ? name : '';
    if (goes) marked.add(name);
  }
  return marked;
}

let latest: ViewTransition | null = null;

/**
 * Cambia de página con una transición: lo que está en las dos viaja de un sitio al otro.
 * `about`: el producto al que se va; entonces solo viaja lo suyo.
 */
export function withTransition(update: () => void, about: string | null) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  const root = document.documentElement;
  const before = mark((name) => about === null || name.endsWith(`-${about}`));
  root.dataset.moving = '';
  const transition = document.startViewTransition(() => {
    update();
    mark((name) => before.has(name));
  });
  latest = transition;
  // Si otra la interrumpe, `ready` falla: no es un error.
  transition.ready.catch(() => {});
  void transition.finished.finally(() => {
    if (latest !== transition) return;
    delete root.dataset.moving;
    for (const element of travellers()) element.style.viewTransitionName = '';
  });
}
