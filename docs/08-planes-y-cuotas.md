# 08 — Planes y cuotas

## Modelo comercial

| Plan | Precio mensual | Monitores | Frecuencia mínima | Alertas | Historial / CSV | Usuarios |
|---|---|---|---|---|---|---|
| **Gratis** (`FREE`) | $0 USD/mes | Hasta 3 | Cada 24 h | Email | Historial de 30 días / sin CSV | 1 |
| **Pro** (`PRO`) | $19 USD/mes | Hasta 30 | Cada 6 h | Email + Telegram instantáneo | Historial completo + exportación CSV | 1 |
| **Agencia** (`AGENCY`) | $49 USD/mes | Hasta 150 | Cada 1 h | Múltiples alertas (email + Telegram) | Historial completo + exportación CSV | Hasta 3 |

- **Gratis** permite validar que la herramienta funciona sin bloquear todo desde el inicio.
- **Pro** desbloquea Telegram instantáneo, historial completo y exportación CSV.
- **Agencia** reduce la frecuencia a 1 h y multiplica la capacidad; «múltiples alertas» y «3 usuarios» quedan como huecos a detallar (ver [Huecos](README.md#huecos-detectados-en-el-documento-fuente)).

## Constantes de negocio

Estas constantes deben existir en un único módulo (`packages/shared/src/plans/limits.ts`) y replicarse en el trigger SQL:

| Constante | `FREE` | `PRO` | `AGENCY` |
|---|---|---|---|
| `MAX_ACTIVE_MONITORS` | 3 | 30 | 150 |
| `MIN_INTERVAL_HOURS` | 24 | 6 | 1 |
| `ALLOWED_INTERVALS` | `[24]` | `[6, 24]` | `[1, 6, 24]` |
| `TELEGRAM_ENABLED` | `false` | `true` | `true` |
| `HISTORY_DAYS` | 30 | todo | todo |
| `CSV_EXPORT` | `false` | `true` | `true` |
| `MAX_SEATS` | 1 | 1 | 3 |

- «Historial básico» del PDF son **30 días** (`DEC-042`). Lo anterior se oculta en la base, no se borra, y vuelve al subir de plan.
- `interval_hours` solo admite `1`, `6` o `24` (restricción del PDF).
- La frecuencia **mínima** es el menor intervalo permitido: `FREE` no puede bajar de 24 h; `PRO` de 6 h; `AGENCY` de 1 h.
- Plan ausente o desconocido ⇒ `FREE`.

## Matriz de permisos por funcionalidad

| Funcionalidad | `FREE` | `PRO` | `AGENCY` |
|---|---|---|---|
| Google OAuth / Magic Link | Sí | Sí | Sí |
| Detección Shopify + selector visual | Sí | Sí | Sí |
| Monitores activos | 3 | 30 | 150 |
| Revisión cada 24 h | Sí | Sí | Sí |
| Revisión cada 6 h | No | Sí | Sí |
| Revisión cada 1 h | No | No | Sí |
| Revisión manual («Revisar ahora») | Sí (con rate limit) | Sí | Sí |
| Alertas por email | Sí | Sí | Sí |
| Alertas por Telegram | No | Sí | Sí |
| Historial completo | No (30 días) | Sí | Sí |
| Exportación CSV | No | Sí | Sí |
| Gráficas simples en panel | Sí (historial disponible) | Sí | Sí |
| Varios usuarios | No | No | Sí (hasta 3, pendiente modelo) |

## Aplicación de cuotas (defensa en profundidad)

1. **UI (extensión y panel):** deshabilita «Añadir monitor» al alcanzar el límite, limita las opciones de frecuencia y muestra el mensaje de mejora:
   - `es`: «Has alcanzado el límite de tu plan. Actualiza a Pro.»
   - `en`: «You've reached your plan limit. Upgrade to Pro.»
2. **API / Edge Function:** valida plan, conteo y frecuencia antes de insertar o actualizar; devuelve códigos de error tipados (`PLAN_LIMIT_REACHED`, `PLAN_INTERVAL_NOT_ALLOWED`).
3. **PostgreSQL (trigger `enforce_monitor_plan_limits`):** última barrera; rechaza crear, activar o cambiar la frecuencia si viola el máximo de monitores activos o el intervalo mínimo. No interviene al guardar lecturas, marcar `ERROR` o pausar. Impide que un cliente manipulado evite la cuota.
4. **Motor de revisión:** solo procesa monitores cuyo `interval_hours` cumple; no hay ruta alternativa que revise más rápido.

### Mensaje de límite

El texto exacto del PDF es:

```text
Has alcanzado el límite de tu plan. Actualiza a Pro.
```

Se recomienda adaptar el nombre del siguiente plan (`Pro` o `Agencia`) cuando el usuario ya está en `PRO`; el literal del PDF se conserva como clave base `plans.limitReached`.

## Cambios de plan

| Evento del MoR (normalizado) | Efecto en `plan_tier` | Notas |
|---|---|---|
| Suscripción creada/activada | `PRO` o `AGENCY` según producto/precio | Identificar usuario por email o metadato `user_id` |
| Suscripción actualizada (cambio de producto) | Nuevo tier correspondiente | Si baja de plan, aplicar política de downgrade |
| Suscripción cancelada / expirada | `FREE` | Mantener datos; monitores por encima del límite según downgrade |
| Pago fallido / período de gracia | Según política del MoR | Mantener tier durante gracia; luego `FREE` |
| Webhook duplicado | Sin efecto | `webhook_events.event_id` idempotente |

### Política de downgrade (decisión derivada)

El PDF no define qué ocurre con los monitores sobrantes al bajar de plan. Propuesta para el MVP (los puntos 1 a 4 los aplica el trigger `users_apply_plan_limits`):

1. No se elimina ningún monitor ni historial.
2. Los monitores que excedan el nuevo límite pasan a `PAUSED` automáticamente (los más antiguos primero); después el usuario puede elegir otros desde la UI de gestión.
3. El usuario puede reactivar hasta el máximo de su nuevo plan; el trigger/API bloquea el resto.
4. La frecuencia de los monitores que queden activos se ajusta a la mínima permitida por el nuevo plan si era más agresiva.
5. Se muestra aviso en la UI y se envía un email informativo.

### Upgrade

- Efecto inmediato en la siguiente petición/consulta de cuota; no requiere re-login.
- Las opciones de frecuencia y canales se habilitan en la UI al refrescar el perfil.
- No se prorratea nada en la aplicación: el prorrateo y los impuestos los gestiona el MoR.

## «Múltiples alertas» y «acceso para 3 usuarios» (`AGENCY`)

- **Múltiples alertas:** interpretación base = varios canales (email + Telegram) y posibilidad de destinatarios adicionales; pendiente de definición de negocio. El MVP puede lanzar `AGENCY` con los canales ya existentes y añadir destinatarios después.
- **3 usuarios:** el modelo del PDF no define organizaciones. Antes de comercializar `AGENCY` como multi-usuario se debe añadir `workspace_members` (ver [Modelo de datos](04-modelo-de-datos.md#extensiones-previstas)). Hasta entonces, `AGENCY` puede venderse como plan de mayor capacidad para un solo usuario, dejando claro el alcance.

## Pruebas de cuota

| Caso | Resultado esperado |
|---|---|
| `FREE` crea 3 monitores activos | Permitido |
| `FREE` intenta el 4.º activo | Rechazado con mensaje de límite |
| `FREE` pausa uno y crea otro | Permitido (conteo = activos) |
| `FREE` intenta frecuencia 6 h | Rechazado (`PLAN_INTERVAL_NOT_ALLOWED`) |
| `PRO` crea 30 activos | Permitido |
| `PRO` intenta frecuencia 1 h | Rechazado |
| `AGENCY` crea 150 activos, frecuencia 1 h | Permitido |
| `PRO` baja a `FREE` con 10 activos | Se pausan los sobrantes; no se borra nada |
| Cliente manipula la petición directa a Supabase | El trigger/RLS rechaza la violación |
| `FREE` pide historial de hace más de 30 días, también con una consulta directa | No llega; solo se dice qué valor regía al empezar el plazo |
| `FREE` sube a `PRO` | Vuelve a verse todo el historial |
| Webhook `PRO` duplicado | Plan se mantiene en `PRO`; `processed_at` no se duplica |

## Criterios de aceptación

- Las cuotas se aplican en UI, API y base de datos.
- Los límites coinciden exactamente con la tabla del PDF.
- Los cambios de plan solo provienen de webhooks verificados e idempotentes.
- El mensaje de límite se muestra localizado en `es`/`en`.
- Un downgrade nunca destruye datos del usuario.
