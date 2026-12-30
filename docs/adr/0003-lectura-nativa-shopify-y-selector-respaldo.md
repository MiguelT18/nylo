# ADR 0003 — Lectura nativa de Shopify y selector CSS como respaldo

- **Estado:** Aceptada
- **Fecha:** 2026-12-30
- **Fuente:** RF-02, RF-03, caso borde 1 y 2

## Contexto

La mayoría de tiendas objetivo usan Shopify. Depender solo de selectores visuales del DOM es frágil ante cambios de tema y sufre con las quejas de fiabilidad del mercado. Shopify expone un endpoint JSON público de producto (`/products/[handle].json`) con título, variantes, precio y disponibilidad. Sin embargo, algunas tiendas/instalaciones pueden restringirlo o bloquear peticiones por User-Agent. Las tiendas no Shopify necesitan un mecanismo genérico.

## Decisión

1. Al agregar una URL de producto, consultar primero `URL_producto + ".json"`.
2. Si la respuesta es HTTP 200 y contiene estructura de producto Shopify (`product` con `title` y `variants`):
   - `is_shopify = true`,
   - extraer título, precio y disponibilidad de la variante principal,
   - no requerir selector CSS.
3. En caso contrario (no Shopify, JSON restringido, respuesta inválida o error):
   - `is_shopify = false`,
   - activar el **selector visual** en el DOM (content script) que resalta elementos bajo el cursor,
   - guardar selector CSS único y valor inicial visible.
4. En revisiones posteriores de un monitor Shopify, si la lectura JSON falla:
   - intentar fallback automático por HTTP + `css_selector` si existe;
   - si también falla, marcar `ERROR`, conservar `last_value` y avisar al usuario con la opción de reseleccionar o reintentar detección.

## Alternativas consideradas

| Alternativa | Motivo de descarte |
|---|---|
| Solo selector CSS | Frágil en Shopify y sujeto a cambios de tema; no aprovecha datos estructurados |
| Solo JSON de Shopify | No cubre tiendas no Shopify ni instalaciones que bloquean `.json` |
| API oficial de Shopify | Requiere app/credenciales por tienda; inviable para competidores arbitrarios |
| Scraping en servidor con navegador headless | Costo y complejidad altos para el MVP; RNF-04 |
| Detección por heurísticas DOM antes de JSON | Más lento y menos fiable que el endpoint estructurado |

## Consecuencias

- **Positivas:** configuración en 1 clic y máxima fiabilidad en Shopify; cobertura universal con selector; degradación controlada con estado `ERROR` visible.
- **Negativas / riesgos:** el selector CSS puede volverse obsoleto si la tienda cambia el diseño; el endpoint `.json` puede estar restringido; la extracción HTML puede fallar por CSP/geo/bloqueo.
- **Mitigaciones:** fallback en cascada, botón «Volver a seleccionar elemento», conservar siempre `last_value`, avisos al usuario, validación con 10 tiendas Shopify + 5 no Shopify antes del lanzamiento.
