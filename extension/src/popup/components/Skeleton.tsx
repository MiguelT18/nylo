import { hasGoogle } from '../../lib/supabase.ts';
import type { Translate } from '../../i18n/index.ts';

/* Formas de lo que está por llegar. Se ocultan al lector de pantalla, que oye solo «Cargando…». */

function Status({ t }: { t: Translate }) {
  return <output className="visually-hidden">{t('common.loading')}</output>;
}

/** Sin sesión guardada: viene la etiqueta del correo. */
export function FormSkeleton({ t }: { t: Translate }) {
  return (
    <>
      <Status t={t} />
      <div className="tag tag-coral tag-still" aria-hidden="true">
        <span className="bone bone-title" />
        <span className="bone bone-line" />
        <span className="bone bone-line bone-short" />
        <span className="bone bone-google" data-google={String(hasGoogle)} />
        <span className="bone bone-field" />
        <span className="bone bone-button" />
      </div>
    </>
  );
}

/** Con sesión guardada: viene la pantalla de la cuenta. */
export function HomeSkeleton({ t }: { t: Translate }) {
  return (
    <>
      <SlotsSkeleton t={t} />
      <div className="account" aria-hidden="true">
        <div className="who">
          <WhoSkeleton />
        </div>
      </div>
    </>
  );
}

export function SlotsSkeleton({ t }: { t: Translate }) {
  return (
    <>
      <Status t={t} />
      <section className="slots" aria-hidden="true">
        <ul className="rail">
          <li className="slot" />
          <li className="slot" />
          <li className="slot" />
        </ul>
        <span className="bone bone-line bone-short usage" />
        <span className="bone bone-title" />
        <span className="bone bone-line" />
        <span className="bone bone-button" />
      </section>
    </>
  );
}

/** Correo y plan, en el pie. */
export function WhoSkeleton() {
  return (
    <>
      <span className="bone bone-line" aria-hidden="true" />
      <span className="bone bone-line bone-short" aria-hidden="true" />
    </>
  );
}
