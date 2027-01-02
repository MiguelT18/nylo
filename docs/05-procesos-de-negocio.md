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
| 5b. Fallback selector | Content Script | Resalta elemento bajo cursor; clic captura selector CSS único y valor visible; `Esc` cancela. Solo admite un precio o un stock que se entiendan (`DEC-059`) |
| 6. Guardar monitor | RPC `create_monitor` | `status = 'ACTIVE'`, `last_checked_at = NOW()`, `interval_hours` por defecto según plan (24/6/1) |
| 7. Historial inicial | RPC `create_monitor` (misma transacción) | `INSERT history(monitor_id, value, recorded_at=NOW())` |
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

**Errores esperados:** límite de plan (`PLAN_LIMIT_REACHED`), URL inválida (`INVALID_URL`), JSON restringido (fallback a selector), fallo de red al validar (permitir reintentar o configurar con selector), monitor duplicado (mismo `user_id`, `url` y `css_selector`: se avisa y no se guarda, `DEC-060`).

**Regla de atomicidad:** el alta del monitor, el historial inicial y el respeto de cuota se completan en una transacción mediante la RPC `create_monitor`; el cliente no puede insertar directamente en `monitors` ni en `history`.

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

1. **Selección de vencidos** (`claim_due_monitors`): `status = 'ACTIVE'` y (`last_checked_at IS NULL` o ya pasó `interval_hours`), más los monitores en `ERROR` con `retry_at` cumplido (DEC-017). Con 10 minutos de margen: sin él, uno de cada hora revisado a las 12:00:07 no tocaría a las 13:00:00 y esperaría dos.
2. **Lotes:** como máximo `REVIEW_BATCH_SIZE` (5) monitores por llamada, porque cada una tiene 2 s de CPU. Si el lote sale lleno, la función se llama a sí misma y sigue con otro (`DEC-063`). Cada tienda se lee de una en una, con un segundo entre páginas, y la misma página se abre una vez por lote.
3. **Extracción:**
   - Shopify: no se hace ninguna petición hasta tener su autorización (`IDEA-015`, T-005). Si una página resulta ser de Shopify, no se vuelve a abrir. Después: `GET {url}.json`; variante principal; precio y `available`.
   - No Shopify: `GET {url}` y aplicar `css_selector`. Es un fallo que el elemento no exista, esté vacío, haya varios con valores distintos, la tienda redirija a su portada o el precio venga en otra moneda (`DEC-065`).
   - Solo se abren páginas públicas: cada dirección y cada redirección se comprueban, por nombre y por IP (`DEC-064`).
   - Antes de abrir una página se consulta el `robots.txt` de su tienda, una vez por lote, también tras una redirección. Si no la permite, no se abre ni se reintenta, y el aviso dice el motivo (`DEC-066`).
4. **Fallo de extracción:** `status = 'ERROR'`; **no** se actualiza `last_value`, **no** se inserta historial y se conserva `last_checked_at` previo. Se suma 1 a `failed_attempts`:
   - fallos 1 a 3: `retry_at = NOW() + 1 hora`; el estado `ERROR` ya es visible, pero todavía no se envía aviso;
   - fallo 4: `retry_at = NULL`, se avisa al usuario y no se vuelve a intentar hasta que actúe.
5. **Lectura dudosa** (DEC-039): si el valor nuevo no se entiende, cuenta como fallo de lectura (punto 4), con cualquier regla: sin historial, sin aviso de cambio y sin tocar `last_value`. Así el producto no dice «revisado ahora» con un precio viejo (`DEC-065`).
6. **Cambio detectado:** se inserta historial con el valor nuevo; se evalúa la regla; si procede se dispara P3; se actualiza `last_value` y `last_checked_at` (y `status = 'ACTIVE'` si estaba en `ERROR` y la lectura tuvo éxito). Si al recuperarse la cuota ya está llena (`PLAN_LIMIT_REACHED`), se guarda la lectura y el monitor pasa a `PAUSED`.
7. **Sin cambio:** solo se actualiza `last_checked_at` (y `status = 'ACTIVE'`).
8. **Aislamiento de fallos:** un monitor con error no detiene el lote.
9. **Solapamiento de ejecuciones:** al tomar un monitor se anota `attempted_at`, y solo ese intento puede guardar su resultado (`save_reading` y `save_failure`). Si mientras tanto el monitor se borró, se pausó, se volvió a elegir o lo tomó otro intento, la lectura se descarta sin avisar.

### Consulta de vencidos

```sql
select *
from public.monitors
where ((status = 'ACTIVE'
        and (last_checked_at is null
             or last_checked_at <= now() - make_interval(hours => interval_hours) + interval '10 minutes'))
    or (status = 'ERROR' and retry_at <= now() + interval '10 minutes'))
  and (attempted_at is null or attempted_at < now() - interval '10 minutes')
order by attempted_at nulls first
limit 5
for update skip locked;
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
5. El usuario puede desvincular (`telegram_chat_id = NULL`) desde la interfaz, a través del servidor: el cliente no puede escribir esa columna.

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

**Rate limit:** máximo 1 revisión manual por monitor cada 60 segundos, aplicado en la base (`claim_monitor`). Un monitor en pausa no se revisa. Insistir a mano no gasta los reintentos automáticos.

## Webhook del Merchant of Record

```text
RECIBIR POST /functions/v1/mor-webhook:
  VERIFICAR firma del proveedor con MOR_WEBHOOK_SECRET
  EXTRAER event_id (o derivar hash estable del payload si el proveedor no lo envía)
  MAPEAR evento y suscripción a (user_email o user_id, plan_tier):
    subscription/created|activated|updated -> plan_tier según producto/precio
    subscription/canceled|expired|past_due -> plan_tier = 'FREE' (según política)
  LLAMAR a apply_subscription_event(event_id, provider, event_type, plan, user_id, email)
    // una transacción: registra el evento, cambia plan_tier y marca processed_at
    // devuelve APPLIED, DUPLICATE, USER_NOT_FOUND o UNKNOWN_PLAN
  RESPONDER 200; si la llamada falla, RESPONDER 5xx para que el MoR reintente
```

**Detalle:**

- El mapeo de `product_id`/`price_id` del MoR a `plan_tier` vive en configuración (`FREE`/`PRO`/`AGENCY`).
- La identificación del usuario se hace por `email` (único) o por metadatos `user_id` enviados al crear el checkout.
- Si algo falla a mitad, la transacción se deshace, el `event_id` no queda registrado y el reintento se procesa entero.
- `processed_at = NULL` solo queda en eventos sin usuario o con plan desconocido, pendientes de conciliar a mano.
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
