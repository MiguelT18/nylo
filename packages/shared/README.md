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

- `normalizePrice(raw: string): string | null` (o resultado tipado con error `INVALID_PRICE`).
- Implementa el pseudocódigo de `docs/06-logica-precios-y-alertas.md`.
- Aritmética decimal; no usar coma flotante binaria para comparar importes.

### `alerts`

- `evaluateAlert({ rule, previousValue, nextValue }): boolean`.
- `ANY`: texto distinto (trim).
- `PRICE_DROP`: precio nuevo < precio anterior (normalizados).
- `STOCK`: estado de stock normalizado distinto (`IN_STOCK` / `OUT_OF_STOCK` / `UNKNOWN`).
- No envía notificaciones; solo decide y permite construir el mensaje.

### `plans`

- Constantes únicas:

| Constante | FREE | PRO | AGENCY |
|---|---|---|---|
| `MAX_ACTIVE_MONITORS` | 3 | 30 | 150 |
| `MIN_INTERVAL_HOURS` | 24 | 6 | 1 |
| `ALLOWED_INTERVALS` | `[24]` | `[6, 24]` | `[1, 6, 24]` |
| `TELEGRAM_ENABLED` | `false` | `true` | `true` |
| `FULL_HISTORY` | `false` | `true` | `true` |
| `CSV_EXPORT` | `false` | `true` | `true` |
| `MAX_SEATS` | 1 | 1 | 3 |

- Deben coincidir con el trigger SQL de `supabase/migrations/0001_init.sql`.

### `shopify`

- `toProductJsonUrl(url: string): string` — añade `.json` al path del producto, limpia query/fragmento.
- `parseShopifyProduct(json: unknown): { title, price, available, variantId } | null`.
- Detección: HTTP 200 + estructura `product` válida con `title` y `variants`.

### `types`

- `PlanTier = 'FREE' | 'PRO' | 'AGENCY'`.
- `AlertRule = 'ANY' | 'PRICE_DROP' | 'STOCK'`.
- `MonitorStatus = 'ACTIVE' | 'PAUSED' | 'ERROR'`.
- `Monitor`, `HistoryEntry`, `UserProfile`, `CreateMonitorInput`.

## Reglas

- Sin `any` implícito; TypeScript estricto.
- Sin acceso a red, DOM, base de datos ni variables de entorno.
- Cada función de dominio tiene pruebas unitarias en `tests/` (ver `docs/11-pruebas-y-validacion.md`).
- Los casos de precio límite y reglas se cubren con la tabla T-PRICE / T-ALERT.

## Referencias

- [Lógica de precios y alertas](../../docs/06-logica-precios-y-alertas.md)
- [Planes y cuotas](../../docs/08-planes-y-cuotas.md)
- [Procesos](../../docs/05-procesos-de-negocio.md)
