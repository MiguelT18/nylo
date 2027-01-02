import type { Translate } from '../../i18n/index.ts';

/**
 * La forma de la pantalla de la cuenta mientras llega (DEC-041). `index.html` lleva
 * la misma hasta que React pinta: si cambia una, cambia la otra. Se oculta al lector
 * de pantalla, que oye solo «Cargando…».
 */
export function HomeSkeleton({ t }: { t: Translate }) {
  return (
    <>
      <output className="visually-hidden">{t('common.loading')}</output>
      <div className="home" aria-hidden="true">
        <div className="here">
          <div className="intro">
            <span className="bone bone-title" />
            <span className="bone bone-title bone-short" />
            <span className="bone bone-text" />
          </div>
          <span className="bone bone-tag" />
        </div>
        <span className="bone bone-button" />
        <div className="account">
          <span className="bone bone-text" />
          <span className="bone bone-meter" />
          <span className="bone bone-text bone-who" />
        </div>
      </div>
    </>
  );
}
