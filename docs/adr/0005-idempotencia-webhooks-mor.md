# ADR 0005 — Idempotencia de webhooks del Merchant of Record

- **Estado:** Aceptada
- **Fecha:** 2026-12-30
- **Fuente:** Caso borde 3, RF-06, RF-01

## Contexto

Los proveedores MoR reintentan la entrega de webhooks ante timeouts o errores. Procesar dos veces un evento de suscripción puede modificar incorrectamente `plan_tier`, duplicar efectos o dejar el plan inconsistente. El documento fuente exige «garantizar idempotencia registrando el `event_id` en base de datos antes de modificar el `plan_tier`», pero el diccionario de datos no define tabla para ello.

## Decisión

1. Crear la tabla `public.webhook_events`:
   - `event_id TEXT PRIMARY KEY` (ID del proveedor o hash estable del payload si no lo aporta),
   - `provider TEXT NOT NULL`,
   - `event_type TEXT`,
   - `received_at TIMESTAMPTZ DEFAULT NOW()`,
   - `processed_at TIMESTAMPTZ NULL`.
2. El endpoint `mor-webhook`:
   - verifica la **firma** con `MOR_WEBHOOK_SECRET`;
   - ejecuta en una transacción (RPC `apply_subscription_event`): intenta insertar `event_id` (`ON CONFLICT DO NOTHING`);
   - si ya existe, responde `200` sin efectos;
   - si es nuevo, mapea el evento a `plan_tier`, actualiza `users.plan_tier` y marca `processed_at`;
   - si la transacción falla, no deja el evento como procesado y el reintento puede aplicarlo.
3. La tabla tiene RLS activa y solo es accesible con `service_role`.
4. Los eventos de planes desconocidos se registran y responden `200` para evitar reintentos infinitos, con alerta en logs para conciliación.

## Alternativas consideradas

| Alternativa | Motivo de descarte |
|---|---|
| No deduplicar (confiar en el proveedor) | El caso borde 3 lo prohíbe explícitamente |
| Guardar el evento en memoria/logs | No es atómico ni persistente entre invocaciones |
| Clave de idempotencia en `users` | No cubre múltiples eventos ni auditoría |
| Procesar fuera de transacción y luego registrar | Ventana de duplicación si falla entre update y registro |

## Consecuencias

- **Positivas:** efectos exactamente una vez para cada `event_id`; auditoría básica de eventos recibidos; reintentos seguros.
- **Negativas / riesgos:** requiere función/transacción SQL o RPC para atomicidad; depende de que el proveedor envíe un identificador estable; hay que mapear eventos del proveedor a tiers.
- **Mitigaciones:** derivar hash estable si falta `event_id`, pruebas con eventos duplicados en staging, logs de conciliación para eventos sin usuario.
