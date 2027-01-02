# supabase/functions — Edge Functions

Funciones serverless de Supabase (Deno/TypeScript). Se despliegan con `supabase functions deploy <nombre>`.

## Funciones

### `check-monitors` — Motor de revisión (P2 + P3)

| Archivo | Qué hace |
|---|---|
| `index.ts` | Lee los secretos y une las piezas con Supabase |
| `handler.ts` | Quién puede llamar (cron con `x-cron-secret`, o una persona con su sesión) y los lotes encadenados |
| `review.ts` | Revisa un monitor: lee, compara, guarda y avisa |
| `database.ts` | Las llamadas a la base (migración `0010`) |

- **Cron:** `POST` con `x-cron-secret`; responde `202` y sigue en segundo plano.
- **Revisar ahora:** `POST {"monitor_id": "…"}` con la sesión; responde `{"result": "ok" | "failed" | "blocked" | "wait" | "paused"}`.
- **Reglas:** [`docs/05`](../../docs/05-procesos-de-negocio.md#p2--evaluación-periódica-y-disparo-de-alertas-cron). Shopify no recibe ninguna petición hasta tener autorización.
- **Registro:** `check`, `batch` y `alert`, con `error_code` y sin correos ni secretos.
- **Comprobar los tipos en Deno:** `pnpm dlx deno@2 check supabase/functions/check-monitors/index.ts`. Las versiones de `deno.json` deben coincidir con las del `package.json` raíz, que usan las pruebas.

### `mor-webhook` — Webhook del Merchant of Record

1. Verificar firma con `MOR_WEBHOOK_SECRET`.
2. Extraer/derivar `event_id`.
3. Mapear producto/precio del MoR a `PRO` o `AGENCY` (o `FREE` en cancelación/expiración); identificar usuario por `user_id` en metadatos o por `email`.
4. Llamar a `apply_subscription_event(...)`, que registra el evento, cambia `plan_tier` y marca `processed_at` en una transacción.
5. Responder `200` a `APPLIED` y `DUPLICATE`; también a `USER_NOT_FOUND` y `UNKNOWN_PLAN`, con alerta en logs. Si la llamada falla, responder `5xx` para que el MoR reintente.

## `_shared/`

| Carpeta | Contenido |
|---|---|
| `alerts/` | `message.ts` (asunto, texto y HTML) y `send.ts` (Resend y Telegram, con reintentos) |
| `i18n/` | Textos de los avisos en `es` y `en` |
| `store/` | `address.ts` (qué direcciones se pueden abrir), `robots.ts` (qué permite cada tienda), `fetch-page.ts` y `read-page.ts` |
| `shopify/` | Pendiente (T-005) |

La lógica de negocio pura (normalización de precios, reglas, cuotas) se importa de `packages/shared`.

## Secretos

Ver `.env.example` en la raíz y [Despliegue y operación](../../docs/12-despliegue-y-operacion.md#2-secretos-de-edge-functions):

- `CRON_SECRET`
- `TELEGRAM_BOT_TOKEN`
- `RESEND_API_KEY`, `ALERT_EMAIL_FROM`
- `MOR_PROVIDER`, `MOR_WEBHOOK_SECRET`
- `REVIEW_BATCH_SIZE`, `FETCH_TIMEOUT_MS`, `DASHBOARD_URL`
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (inyectadas por Supabase)

## Reglas

- `service_role` solo aquí, nunca en `extension/` ni `dashboard/`.
- No loguear tokens, secretos ni emails completos.
- Fallos de alerta no revierten `last_value` ni el historial.
- Cada función debe ser idempotente o segura ante reintentos.

## Pruebas

El motor se prueba entero en `supabase/tests/engine.test.ts`, sin red, y su base en `migrations.test.ts`. Faltan las del webhook (T-008).
