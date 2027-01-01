# packages/shared — Dominio compartido

Lógica pura de negocio en TypeScript, sin dependencias del navegador ni de Supabase, reutilizada por la extensión, el panel y (adaptada al runtime Deno) por las Edge Functions.

## Módulos

```text
packages/shared/
├── README.md
├── src/
│   ├── pricing/     # NormalizarPrecio
│   ├── alerts/      # EvaluarYNotificar / reglas ANY, PRICE_DROP, STOCK
│   ├── plans/       # Límites y cuotas por plan
│   ├── shopify/     # Detección de URL y parseo de producto Shopify
│   └── types/       # Tipos de dominio
└── tests/
```

## Contratos

### `pricing`

- `normalizePrice(raw)`: decimal con punto y sin miles, o `null` (`INVALID_PRICE`).
- `comparePrices(a, b)`: compara dos precios normalizados.
- `formatPrice(price, locale)`: `1 299,50` en `es` y `1,299.50` en `en`.
- Implementa las reglas de `docs/06-logica-precios-y-alertas.md`.
- Aritmética decimal; no usar coma flotante binaria para comparar importes.

### `alerts`

- `evaluateAlert({ rule, previousValue, nextValue }): { changed, notify, error }`. `changed` indica si hay que guardar historial; `error` es `INVALID_PRICE` o `null`.
- `toStockState(raw)`: reconoce textos completos, no frases.
- `ANY`: texto distinto (trim).
- `PRICE_DROP`: precio nuevo < precio anterior (normalizados).
- `STOCK`: estado de stock normalizado distinto (`IN_STOCK` / `OUT_OF_STOCK` / `UNKNOWN`); dos textos no reconocidos se comparan literalmente.
- No envía notificaciones; solo decide y permite construir el mensaje.

### `plans`

- `PLAN_LIMITS` y `getPlanLimits(plan)`, que trata un plan ausente o desconocido como `FREE`. `MIN_INTERVAL_HOURS` es el primer valor de `allowedIntervals`.

| Constante | FREE | PRO | AGENCY |
|---|---|---|---|
| `MAX_ACTIVE_MONITORS` | 3 | 30 | 150 |
| `MIN_INTERVAL_HOURS` | 24 | 6 | 1 |
| `ALLOWED_INTERVALS` | `[24]` | `[6, 24]` | `[1, 6, 24]` |
| `TELEGRAM_ENABLED` | `false` | `true` | `true` |
| `HISTORY_DAYS` | 30 | `null` (todo) | `null` (todo) |
| `CSV_EXPORT` | `false` | `true` | `true` |
| `MAX_SEATS` | 1 | 1 | 3 |

- Deben coincidir con las funciones SQL; lo comprueba `supabase/tests/migrations.test.ts`.

### `shopify`

- `normalizeProductUrl(url)`: forma canónica sin colección, parámetros ni fragmento; conserva el prefijo de idioma o país. `null` si no es una URL de producto.
- `toProductJsonUrl(url)`: la anterior más `.json`.
- `parseShopifyProduct(json: unknown): { title, price, available, variantId } | null`. Lee la primera variante; `available` es `null` si la tienda no lo publica.
- Detección: HTTP 200 + estructura `product` válida con `title` y `variants`.

### `types`

- `PlanTier = 'FREE' | 'PRO' | 'AGENCY'`.
- `AlertRule = 'ANY' | 'PRICE_DROP' | 'STOCK'`.
- `MonitorStatus = 'ACTIVE' | 'PAUSED' | 'ERROR'`.
- `StockState`, `IntervalHours` y `Locale`.
- Los tipos de las filas (`Monitor`, `HistoryEntry`, `UserProfile`) saldrán del esquema con `supabase gen types` (T-002).

## Reglas

- Sin `any` implícito; TypeScript estricto.
- Las importaciones llevan extensión `.ts` para que el mismo código sirva en Deno (Edge Functions).
- Sin acceso a red, DOM, base de datos ni variables de entorno.
- Cada función de dominio tiene pruebas unitarias en `tests/` (ver `docs/11-pruebas-y-validacion.md`).
- Los casos de precio límite y reglas se cubren con la tabla T-PRICE / T-ALERT.

## Referencias

- [Lógica de precios y alertas](../../docs/06-logica-precios-y-alertas.md)
- [Planes y cuotas](../../docs/08-planes-y-cuotas.md)
- [Procesos](../../docs/05-procesos-de-negocio.md)
