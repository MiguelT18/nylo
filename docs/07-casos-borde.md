# 07 — Manejo de casos borde

## Casos borde especificados en el documento fuente

| # | Escenario | Causa probable | Acción del sistema |
|---|---|---|---|
| 1 | Fallo de lectura JSON en Shopify | Acceso `.json` restringido o bloqueo por User-Agent | Intentar fallback automático vía HTTP con selector CSS; si falla, marcar `ERROR` y avisar al usuario |
| 2 | Cambio de diseño en tienda externa | El competidor actualizó su tema y el selector dejó de existir | Conservar `last_value`, marcar estado `ERROR` y habilitar botón «Volver a seleccionar elemento» |
| 3 | Webhooks duplicados del MoR | Reintento automático de eventos de suscripción | Garantizar idempotencia registrando el `event_id` en base de datos antes de modificar el `plan_tier` |

### Desarrollo del caso 1 — Fallo de lectura JSON en Shopify

```text
monitor.is_shopify == true:
  GET (monitor.url + ".json") con timeout y User-Agent de Nylo
  SI HTTP != 200 o JSON inválido o falta product/variants:
    SI existe monitor.css_selector:
      reintentar vía GET HTML + css_selector
      SI éxito: continuar flujo normal (y mantener is_shopify=true o marcarlo para revisión)
      SINO: status = 'ERROR'; notificar al usuario; conservar last_value
    SINO:
      status = 'ERROR'
      notificar al usuario con acción "Volver a seleccionar elemento"
```

- El aviso se envía al agotar los 3 reintentos automáticos (DEC-017); mientras tanto, el estado `ERROR` ya se ve en la interfaz.
- Notificación al usuario: email/aviso en la UI indicando que el monitor no pudo leerse y que puede revisar el selector o la URL.
- No se inserta historial con valores vacíos ni se modifica `last_value`.
- `last_checked_at` conserva la última revisión **exitosa** (RNF-02).

### Desarrollo del caso 2 — Selector CSS obsoleto

- La extracción devuelve `null`/vacío o el elemento no existe en el DOM.
- El monitor pasa a `ERROR`; `last_value` se conserva íntegro.
- En el popup y en el panel se muestra el botón **«Volver a seleccionar elemento»**, que abre la URL del monitor en una pestaña y reactiva el content script de selección. Hoy se hace desde el popup, con la página del producto abierta («Volver a elegir»); el botón del panel está pendiente.
- Tras guardar el nuevo selector y el valor visible (RPC `reselect_monitor`), el monitor vuelve a `ACTIVE` y se actualiza `last_checked_at`.
- Si la tienda migró a Shopify (o ya expone `.json`), ofrecer «Reintentar detección automática».

### Desarrollo del caso 3 — Webhooks duplicados del MoR

- El webhook calcula/extrae un `event_id` estable (ID del proveedor o hash del payload + tipo).
- En la misma transacción (RPC `apply_subscription_event`):
  1. `INSERT INTO webhook_events(event_id, provider, event_type) VALUES (...) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`.
  2. Si no hay fila devuelta → el evento ya fue procesado; responder `200` sin cambiar `plan_tier`.
  3. Si hay fila → actualizar `users.plan_tier`, marcar `processed_at = NOW()` y confirmar.
- Si la transacción falla, no queda `event_id` huérfano y el reintento del proveedor puede procesarlo.
- Responder siempre `2xx` a eventos ya procesados para detener reintentos del MoR.

## Casos borde derivados (propuesta técnica)

| # | Escenario | Acción propuesta |
|---|---|---|
| D1 | Timeout de red al leer la tienda | Timeout `FETCH_TIMEOUT_MS` (15 s); contar como fallo de extracción → `ERROR` con hasta 3 reintentos, uno por hora (DEC-017) |
| D2 | Tienda devuelve 429/5xx | No modificar `last_value`; mismos reintentos que D1; no alertar como cambio |
| D3 | Producto eliminado (404) | `status = 'ERROR'`; avisar al usuario; conservar historial |
| D4 | URL con variantes/query (`?variant=123`) | Normalizar en la creación; conservar el `variant_id` si es la variante principal; para Shopify usar el path del producto |
| D5 | Precio no parseable (`gratis`, `Consultar`) | No es un valor nuevo con ninguna regla: cuenta como lectura fallida y se conserva el último bueno (`DEC-065`) |
| D6 | Varias variantes en Shopify | MVP: variante principal (`variants[0]` o `selectedVariant`); documentar en `monitor_variants` como extensión |
| D7 | Conflicto de ejecuciones del cron | `FOR UPDATE SKIP LOCKED` y `attempted_at`: solo guarda y avisa el último intento |
| D8 | Revisión manual durante cron | Mismo pipeline y bloqueo por monitor; rate limit de 1/min por monitor |
| D9 | Telegram no vinculado | Omitir Telegram; enviar solo email (según plan) |
| D10 | Plan `FREE` con Telegram vinculado | Omitir Telegram por cuota de plan; mantener email |
| D11 | Upgrade/downgrade de plan | Upgrade aplica en la siguiente comprobación; downgrade no borra monitores, bloquea activar por encima del límite y ajusta frecuencia mínima |
| D12 | Borrado del monitor durante revisión | El update posterior del motor no debe resucitarlo; verificar existencia y abortar silenciosamente |
| D13 | Sesión caducada en la extensión | Refrescar token; si falla, pedir login sin perder el formulario |
| D14 | Cambio de idioma | Actualizar `users.language` y recargar diccionario; las alertas siguientes usan el nuevo idioma |
| D15 | Selector elige un contenedor grande | La etiqueta dice que es demasiado texto o que hay varios precios, y el clic no lo elige (`DEC-059`) |
| D16 | Mismo monitor duplicado | No se repite el mismo dato de la misma página; el popup avisa si la página ya se vigila y deja vigilar otro dato (`DEC-060`) |
| D17 | Tienda con precio en varias monedas/geolocalización | Si la moneda escrita cambia, cuenta como lectura fallida: no se comparan importes de monedas distintas (`DEC-065`) |
| D18 | Límite de tamaño de mensaje de Telegram | Truncar título/URL si excede; los campos de la alerta son cortos |
| D19 | Firma de webhook inválida | Rechazar con `401`/`400` sin registrar efecto |
| D20 | Evento de MoR para email sin usuario | Registrar el evento y responder `200` con alerta en logs para conciliación manual |
| D21 | Dirección que lleva a la red interna (IP, `localhost`, redirección o DNS) | No se abre, no se reintenta y se avisa (`DEC-064`) |
| D22 | La tienda redirige el producto retirado a su portada | Lectura fallida: el mismo selector podría señalar el precio de otra cosa |
| D23 | El `robots.txt` de la tienda no permite leer la página | No se abre, no se reintenta y se avisa con el motivo (`DEC-066`) |

## Criterios de aceptación de manejo de errores

1. Ningún fallo de extracción borra ni sobrescribe `last_value`.
2. El estado `ERROR` es visible en extensión y panel con `last_checked_at` de la última revisión exitosa.
3. Todo caso borde deja traza en logs estructurados (`monitor_id`, `user_id`, motivo, timestamp).
4. Los webhooks duplicados no producen doble cambio de plan ni errores `5xx`.
5. El usuario puede recuperarse de los casos 1 y 2 sin contactar soporte (reseleccionar elemento o reintentar detección).
