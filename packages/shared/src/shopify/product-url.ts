// `URL` existe en navegador, Deno y Node; se declara aquí para no cargar los
// tipos del DOM en el dominio.
declare const URL: { parse(url: string): { protocol: string; origin: string; pathname: string } | null };

const PRODUCT_PATH = /^(?<prefix>\/[a-z]{2}(?:-[a-z]{2,4})?)?(?:\/collections\/[^/]+)?\/products\/(?<handle>[^/]+?)(?:\.(?:json|js))?\/?$/i;

/**
 * Reduce la URL de un producto a su forma canónica: sin colección, parámetros
 * ni fragmento. Conserva el prefijo de idioma o país, que puede cambiar el
 * precio. Devuelve `null` si no tiene forma de producto de Shopify.
 */
export function normalizeProductUrl(raw: string): string | null {
  const url = URL.parse(raw.trim());
  if (url === null || !/^https?:$/.test(url.protocol)) return null;

  const { prefix = '', handle } = PRODUCT_PATH.exec(url.pathname)?.groups ?? {};
  return handle ? `${url.origin}${prefix}/products/${handle}` : null;
}

export function toProductJsonUrl(raw: string): string | null {
  const url = normalizeProductUrl(raw);
  return url && `${url}.json`;
}
