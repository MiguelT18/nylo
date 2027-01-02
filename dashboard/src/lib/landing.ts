/** Al pausar o reanudar, la fila cambia de grupo: la pone a la vista y la hace parpadear al llegar. */
export const showWhereItWent = (id: string) =>
  setTimeout(() => {
    const row = document.getElementById(`menu-${id}`)?.closest<HTMLElement>('.products li');
    if (!row) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // `nearest` no mueve nada si ya se ve entera; el margen de la fila la aparta de las barras fijas.
    row.scrollIntoView({ block: 'nearest', behavior: calm ? 'instant' : 'smooth' });
    // Empieza cuando se ve, no mientras la página aún baja.
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        seen.disconnect();
        row.dataset.landed = '';
        row.addEventListener('animationend', () => delete row.dataset.landed, { once: true });
      },
      { threshold: 0.9 },
    );
    seen.observe(row);
  });
