# 05 — Especificación de procesos

## P1 — Creación y validación de un nuevo monitor

**Disparador:** solicitud «Añadir Monitor» enviada por el usuario desde el popup o el panel web.

```text
PARA CADA solicitud de "Añadir Monitor" enviada por el Usuario:
  OBTENER datos del Usuario (plan_tier) y conteo actual de monitores activos.
  SI conteo_actual ES MAYOR O IGUAL AL límite_del_plan ENTONCES
    RECHAZAR operación.
    MOSTRAR mensaje: "Has alcanzado el límite de tu plan. Actualiza a Pro."
  SINO
    INTENTAR obtener datos JSON desde (URL_producto + ".json").
    SI la respuesta HTTP es 200 Y contiene estructura de producto Shopify ENTONCES
      ESTABLECER is_shopify = VERDADERO.
      EXTRAER título, precio actual y disponibilidad de variante principal.
    SINO
      ESTABLECER is_shopify = FALSO.
      ACTIVAR selector visual en el DOM para que el Usuario elija el elemento.
      CAPTURAR css_selector único y valor inicial visible.
    FIN SI
    GUARDAR registro en tabla `monitors` con status = 'ACTIVE' y last_checked_at = AHORA.
    INSERTAR valor inicial en tabla `history`.
    DEVOLVER confirmación visual al Usuario.
  FIN SI
```

### Detalle operativo

| Paso | Componente | Validaciones |
|---|---|---|
| 1. Pedir URL | Popup / panel | URL `http(s)` válida; se elimina query y fragmento para construir la variante `.json` |
| 2. Leer usuario y cuota | Edge Function o cliente + RLS | Plan `FREE`/`PRO`/`AGENCY`; conteo de `monitors` con `status = 'ACTIVE'` |
| 3. Rechazo por límite | UI + API | Mensaje localizado en `es`/`en`; no se crea nada |
| 4. Probar JSON Shopify | `packages/shared/shopify` + backend | `GET {url}.json`; timeout `FETCH_TIMEOUT_MS`; valida `product.title`, `product.variants[]` |
| 5a. Éxito Shopify | Backend | `title` = `product.title`; `last_value` = precio/stock de la variante principal; `is_shopify = true`; `css_selector = null` |
| 5b. Fallback selector | Content Script | Resalta elemento bajo cursor; clic captura selector CSS único y valor visible; `Esc` cancela |
| 6. Guardar monitor | Backend (API) | `status = 'ACTIVE'`, `last_checked_at = NOW()`, `interval_hours` por defecto según plan (24/6/1) |
| 7. Historial inicial | Backend | `INSERT history(monitor_id, value, recorded_at=NOW())` |
| 8. Confirmación | UI | Toast/estado con título y valor inicial; el monitor aparece en la lista |

**Contrato de creación (conceptual):**

```text
CreateMonitorInput {
  url: string
  title?: string            // obligatorio si no es Shopify
  alert_rule: 'ANY' | 'PRICE_DROP' | 'STOCK'
  interval_hours?: 1 | 6 | 24
  css_selector?: string      // obligatorio si no es Shopify
  initial_value: string
  is_shopify: boolean
}
```

**Errores esperados:** límite de plan (`PLAN_LIMIT_REACHED`), URL inválida (`INVALID_URL`), JSON restringido (fallback a selector), fallo de red al validar (permitir reintentar o configurar con selector), monitor duplicado (misma `user_id` + `url`; comportamiento propuesto: advertir y no duplicar).

**Regla de atomicidad:** el alta del monitor, el historial inicial y el respeto de cuota deben completarse en una transacción lógica; si falla el historial, no debe quedar el monitor huérfano.

## P2 — Evaluación periódica y disparo de alertas (cron)

**Disparador:** ejecución programada cada hora del motor de revisión.

```text
CADA 1 hora (ejecución programada del sistema):
  OBTENER monitores cuyo status = 'ACTIVE'
    Y (AHORA - last_checked_at) >= interval_hours.
  PARA CADA monitor en la lista:
    SI monitor.is_shopify ES VERDADERO ENTONCES
      EJECUTAR lectura JSON en (monitor.url + ".json").
    SINO
      EJECUTAR extracción HTML usando monitor.css_selector.
    FIN SI
    SI la extracción FALLA ENTONCES
      ACTUALIZAR monitor.status = 'ERROR'.
      CONTINUAR con el siguiente monitor.
    FIN SI
    COMPARAR valor_nuevo CON monitor.last_value.
    SI valor_nuevo ES DIFERENTE DE monitor.last_value ENTONCES
      INSERTAR (monitor.id, valor_nuevo, AHORA) en tabla `history`.
      EVALUAR si cumple monitor.alert_rule:
        SI alert_rule = 'ANY' O
           (alert_rule = 'PRICE_DROP' Y precio_nuevo < precio_anterior) O
           (alert_rule = 'STOCK' Y cambió disponibilidad) ENTONCES
          DISPARAR Proceso P3 (Envío de Alertas).
      FIN SI
      ACTUALIZAR monitor.last_value = valor_nuevo.
    FIN SI
    ACTUALIZAR monitor.last_checked_at = AHORA.
  FIN PARA
```

### Detalle operativo

1. **Selección de vencidos:** `status = 'ACTIVE'` y (`last_checked_at IS NULL` o `NOW() - last_checked_at >= interval_hours`). El índice `monitors_due_idx` cubre el filtro.
2. **Lotes:** procesar como máximo `REVIEW_BATCH_SIZE` monitores por ejecución para respetar el límite de tiempo de la Edge Function; si quedan pendientes, la siguiente ejecución (o una re-invocación) los toma.
3. **Extracción:**
   - Shopify: `GET {url}.json`; variante principal; precio y `available`.
   - No Shopify: `GET {url}` (o pestaña activa si el usuario lanzó revisión manual) y aplicar `css_selector`; si el elemento no existe o el resultado está vacío → fallo.
4. **Fallo de extracción:** `status = 'ERROR'`; **no** se actualiza `last_value`, **no** se inserta historial y se conserva `last_checked_at` previo. Según el caso borde 1, se notifica al usuario.
5. **Cambio detectado:** se inserta historial con el valor nuevo; se evalúa la regla; si procede se dispara P3; se actualiza `last_value` y `last_checked_at` (y `status = 'ACTIVE'` si estaba en `ERROR` y la lectura tuvo éxito).
6. **Sin cambio:** solo se actualiza `last_checked_at` (y `status = 'ACTIVE'`).
7. **Aislamiento de fallos:** un monitor con error no detiene el lote.
8. **Solapamiento de ejecuciones:** usar bloqueo lógico por monitor (o `FOR UPDATE SKIP LOCKED`) para evitar alertas duplicadas si una ejecución tarda más de una hora.

### Consulta de vencidos

```sql
select *
from public.monitors
where status = 'ACTIVE'
  and (last_checked_at is null
       or now() - last_checked_at >= make_interval(hours => interval_hours))
order by last_checked_at nulls first
limit 25;
```

## P3 — Evaluación y envío de alertas

**Disparador:** P2 detecta un valor distinto que cumple la regla del monitor. También puede ejecutarse en la revisión manual exitosa.

```text
FUNCIÓN EvaluarYNotificar(monitor: OBJETO, valor_nuevo_raw: CADENA)
INICIO
  debe_notificar <- FALSO
  precio_anterior <- NormalizarPrecio(monitor.last_value)
  precio_nuevo <- NormalizarPrecio(valor_nuevo_raw)
  SEGÚN monitor.alert_rule HACER
    CASO 'ANY':
      SI valor_nuevo_raw != monitor.last_value ENTONCES debe_notificar <- VERDADERO
    CASO 'PRICE_DROP':
      SI precio_nuevo < precio_anterior ENTONCES debe_notificar <- VERDADERO
    CASO 'STOCK':
      SI EsEstadoStockDiferente(monitor.last_value, valor_nuevo_raw) ENTONCES debe_notificar <- VERDADERO
  FIN SEGÚN
  SI debe_notificar == VERDADERO ENTONCES
    mensaje <- ConstruirMensaje(monitor.title, monitor.last_value, valor_nuevo_raw, monitor.url)
    usuario <- ObtenerUsuario(monitor.user_id)
    SI usuario.telegram_chat_id != NULO ENTONCES
      EnviarTelegram(usuario.telegram_chat_id, mensaje)
    FIN SI
    EnviarEmail(usuario.email, "Alerta de cambio: " + monitor.title, mensaje)
  FIN SI
FIN
```

### Reglas de canal por plan

| Plan | Email | Telegram | Notas |
|---|---|---|---|
| `FREE` | Sí (obligatorio) | No | Solo email según la tabla de planes |
| `PRO` | Sí | Sí, si `telegram_chat_id` está vinculado | Historial completo y CSV |
| `AGENCY` | Sí | Sí, múltiples alertas | Ver hueco «múltiples alertas» |

> El pseudocódigo fuente envía Telegram si existe `telegram_chat_id` y email a continuación. La restricción por plan se aplica antes de llamar al canal: en `FREE` se omite Telegram aunque exista el chat.

### Construcción del mensaje

```text
Asunto email: "Alerta de cambio: {title}" / "Price alert: {title}"

Cuerpo (es):
  Producto: {title}
  Antes: {last_value}
  Ahora: {valor_nuevo_raw}
  URL: {url}
  Fecha: {recorded_at en zona/localización del usuario}

Cuerpo (en):
  Product: {title}
  Before: {last_value}
  Now: {valor_nuevo_raw}
  URL: {url}
  Date: {recorded_at in user locale}
```

Teléfono/Telegram: mensaje de texto plano con enlaces a la URL del producto y, si aplica, al panel del monitor.

### Semántica de fallos de alerta

- Un fallo de Telegram o email **no revierte** la actualización de `last_value` ni el historial ya insertado (evita alertas repetidas infinitas).
- El fallo se registra en logs (y en el futuro en `alert_deliveries`); se aplican reintentos acotados solo para errores transitorios de red/5xx.
- Si falta `telegram_chat_id`, no se intenta Telegram; el email sigue siendo el canal universal.
- Si Resend falla definitivamente, se registra el error y el monitor sigue `ACTIVE`.

## Vinculación de Telegram

El PDF exige `users.telegram_chat_id` pero no detalla el flujo; se propone el siguiente (decisión derivada):

1. El usuario pulsa «Vincular Telegram» en el popup o panel.
2. El sistema genera un código corto de un solo uso (p. ej. `NYLO-7F3K9A`), válido 10 minutos, asociado a `user_id`.
3. Se muestra el enlace `https://t.me/<bot>?start=<codigo>` o se indica enviar `/start <codigo>` al bot.
4. El bot/webhook recibe el update, resuelve el código, guarda `chat_id` en `users.telegram_chat_id` y responde confirmación.
5. El usuario puede desvincular (`telegram_chat_id = NULL`) desde la interfaz.

Implementación MVP sugerida: un pequeño handler de updates del bot (Edge Function adicional) o el bot gestionado que envíe el `chat_id` a un endpoint autenticado. Si se pospone, el campo queda `NULL` y solo se envían emails.

## Revisión manual («Revisar ahora»)

```text
USUARIO pulsa "Revisar ahora" para un monitor:
  VERIFICAR sesión y propiedad del monitor (RLS)
  EJECUTAR extracción inmediata (mismo pipeline que P2 para ese monitor)
  SI éxito:
    actualizar last_checked_at, status = 'ACTIVE', last_value, history y alerta si aplica
    devolver "Última revisión: hace 0 min" y valor actual
  SI fallo:
    status = 'ERROR'
    devolver error visible con opción "Volver a seleccionar elemento" (no Shopify)
```

**Rate limit:** máximo 1 revisión manual por monitor cada 60 segundos (propuesto) para evitar abuso y bloqueos de tiendas.

## Webhook del Merchant of Record

```text
RECIBIR POST /functions/v1/mor-webhook:
  VERIFICAR firma del proveedor con MOR_WEBHOOK_SECRET
  EXTRAER event_id (o derivar hash estable del payload si el proveedor no lo envía)
  INSERTAR en webhook_events(event_id, provider, event_type) ON CONFLICT DO NOTHING
  SI no se insertó (evento ya recibido):
    RESPONDER 200 sin re-aplicar efectos  // idempotencia
  MAPEAR evento y suscripción a (user_email o user_id, plan_tier):
    subscription/created|activated|updated -> plan_tier según producto/precio
    subscription/canceled|expired|past_due -> plan_tier = 'FREE' (según política)
  ACTUALIZAR public.users SET plan_tier = ...
  MARCAR webhook_events.processed_at = NOW()
  RESPONDER 200
```

**Detalle:**

- El mapeo de `product_id`/`price_id` del MoR a `plan_tier` vive en configuración (`FREE`/`PRO`/`AGENCY`).
- La identificación del usuario se hace por `email` (único) o por metadatos `user_id` enviados al crear el checkout.
- Si el evento falla a mitad, `processed_at` queda `NULL`; un reintento no inserta de nuevo el `event_id`, por lo que se debe reintentar el procesamiento del evento pendiente (o usar procesamiento transaccional). Para el MVP, realizar el registro y el update en la misma transacción SQL/RPC.
- Cambios de plan a la baja: los monitores existentes no se borran; se bloquean nuevas activaciones por encima del límite (ver [Planes y cuotas](08-planes-y-cuotas.md#cambios-de-plan)).

## Matriz de procesos y requisitos

| Proceso | Requisitos cubiertos |
|---|---|
| P1 | RF-02, RF-03, RF-04, RF-06, RNF-02, RNF-03 |
| P2 | RF-02, RF-03, RF-05, RNF-02, RNF-04 |
| P3 | RF-05, RNF-03 |
| Webhook MoR | RF-01, RF-06, caso borde 3 |
| Vinculación Telegram | RF-05 |
| Revisión manual | RF-04, RNF-02 |
