/** Si la fila cambió de sitio o desapareció, devuelve el foco a su botón o, si ya no está, al título. */
export const restoreFocus = (id: string) =>
  setTimeout(() => {
    if (document.activeElement !== document.body) return;
    (document.getElementById(id) ?? document.querySelector<HTMLElement>('main h1'))?.focus();
  });
