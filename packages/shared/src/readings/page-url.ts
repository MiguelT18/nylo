// `URL` existe en navegador, Deno y Node; se declara aquí para no cargar los
// tipos del DOM en el dominio.
declare const URL: {
  parse(url: string): { protocol: string; origin: string; pathname: string; search: string } | null;
};

// Parámetros de campañas: cambian en cada visita y no dicen qué producto es.
const TRACKING = /^(?:utm_.+|gclid|gbraid|wbraid|dclid|fbclid|msclkid|ttclid|yclid|mc_[ce]id|_ga|_gl|srsltid)$/i;

/**
 * La dirección que se guarda de una página: sin fragmento, usuario ni parámetros
 * de campaña. Conserva los demás, que pueden elegir la talla o el color.
 * `null` si no es una página web.
 */
export function toPageUrl(raw: string): string | null {
  const url = URL.parse(raw.trim());
  if (url === null || !/^https?:$/.test(url.protocol)) return null;
  const query = url.search
    .slice(1)
    .split('&')
    .filter((part) => part !== '' && !TRACKING.test(part.split('=')[0] ?? ''))
    .join('&');
  return url.origin + url.pathname + (query && `?${query}`);
}
