# supabase/functions — Edge Functions

Funciones serverless de Supabase (Deno/TypeScript). Se despliegan con `supabase functions deploy <nombre>`.

## Funciones

### `check-monitors` — Motor de revisión (P2 + P3)

- **Disparo:** cron horario protegido con cabecera `x-cron-secret: <CRON_SECRET>`; también admite revisión manual de un monitor (desde la extensión/panel, autenticada con JWT de usuario).
- **Lógica:**
  1. Seleccionar monitores `ACTIVE` vencidos (`NOW() - last_checked_at >= interval_hours` o `last_checked_at IS NULL`) y monitores en `ERROR` con `retry_at <= NOW()`, ordenados por `last_checked_at`, límite `REVIEW_BATCH_SIZE`.
  2. Por monitor: `is_shopify` → `GET url + ".json"`; si no → `GET` HTML + `css_selector`.
  3. Fallo de extracción → `status = 'ERROR'`, conservar `last_value`, sumar `failed_attempts` y programar `retry_at` (+1 h). Al cuarto fallo, `retry_at = NULL` y se avisa al usuario. Continuar.
  4. Éxito y cambio → insertar `history`, evaluar regla (`ANY`/`PRICE_DROP`/`STOCK`), disparar P3, actualizar `last_value`; siempre actualizar `last_checked_at` y `status = 'ACTIVE'`.
- **Lotes y concurrencia:** evitar solapamientos por monitor (`FOR UPDATE SKIP LOCKED` o bloqueo lógico); timeout por fetch (`FETCH_TIMEOUT_MS`).
- **Rate limit manual:** 1 revisión por monitor cada 60 s.

### `mor-webhook` — Webhook del Merchant of Record

1. Verificar firma con `MOR_WEBHOOK_SECRET`.
2. Extraer/derivar `event_id`.
3. Mapear producto/precio del MoR a `PRO` o `AGENCY` (o `FREE` en cancelación/expiración); identificar usuario por `user_id` en metadatos o por `email`.
4. Llamar a `apply_subscription_event(...)`, que registra el evento, cambia `plan_tier` y marca `processed_at` en una transacción.
5. Responder `200` a `APPLIED` y `DUPLICATE`; también a `USER_NOT_FOUND` y `UNKNOWN_PLAN`, con alerta en logs. Si la llamada falla, responder `5xx` para que el MoR reintente.

## `_shared/`

| Carpeta | Contenido previsto |
|---|---|
| `alerts/` | `telegram.ts` (envío Bot API), `email.ts` (Resend), `message.ts` (plantillas `es`/`en`) |
| `shopify/` | `fetch.ts` (JSON/HTML con timeout), `parse.ts` (producto/variante/precio/stock), `extract.ts` (CSS selector en HTML) |

La lógica de negocio pura (normalización de precios, reglas, cuotas) se comparte con `packages/shared` y debe mantenerse sincronizada.

## Secretos

Ver `.env.example` en la raíz y [Despliegue y operación](../../docs/12-despliegue-y-operacion.md#2-secretos-de-edge-functions):

- `CRON_SECRET`
- `TELEGRAM_BOT_TOKEN`
- `RESEND_API_KEY`, `ALERT_EMAIL_FROM`
- `MOR_PROVIDER`, `MOR_WEBHOOK_SECRET`
- `REVIEW_BATCH_SIZE`, `FETCH_TIMEOUT_MS`
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (inyectadas por Supabase)

## Reglas

- `service_role` solo aquí, nunca en `extension/` ni `dashboard/`.
- No loguear tokens, secretos ni emails completos.
- Fallos de alerta no revierten `last_value` ni el historial.
- Cada función debe ser idempotente o segura ante reintentos.

## Pruebas

- Simular respuestas Shopify/HTML y verificar P2/P3.
- Probar duplicados y firmas inválidas del webhook.
- Probar fallback y estado `ERROR` sin sobrescribir `last_value`.
