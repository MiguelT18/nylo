# 04 — Modelo de datos

## Diagrama entidad-relación

```mermaid
erDiagram
    AUTH_USERS ||--|| USERS : "id (1:1)"
    USERS ||--o{ MONITORS : "user_id"
    MONITORS ||--o{ HISTORY : "monitor_id"

    USERS {
        uuid id PK
        varchar email UK
        plan_tier plan_tier
        varchar telegram_chat_id
        char(2) language
        timestamptz created_at
        timestamptz updated_at
    }

    MONITORS {
        uuid id PK
        uuid user_id FK
        text url
        varchar title
        boolean is_shopify
        text css_selector
        alert_rule alert_rule
        varchar last_value
        timestamptz last_checked_at
        int interval_hours
        monitor_status status
        int failed_attempts
        timestamptz retry_at
        timestamptz attempted_at
        timestamptz created_at
        timestamptz updated_at
    }

    HISTORY {
        uuid id PK
        uuid monitor_id FK
        varchar value
        timestamptz recorded_at
    }

    WEBHOOK_EVENTS {
        text event_id PK
        text provider
        text event_type
        timestamptz received_at
        timestamptz processed_at
    }
```

## Enumeraciones

| Enum | Valores | Valor por defecto | Uso |
|---|---|---|---|
| `plan_tier` | `FREE`, `PRO`, `AGENCY` | `FREE` | Nivel de suscripción del usuario |
| `alert_rule` | `ANY`, `PRICE_DROP`, `STOCK` | — (obligatorio) | Regla que dispara la alerta |
| `monitor_status` | `ACTIVE`, `PAUSED`, `ERROR` | `ACTIVE` | Estado operativo del monitor |

## Diccionario de entidades

### `users`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `UUID` | PK, FK → `auth.users(id)` `ON DELETE CASCADE` | Identificador único vinculado a Supabase Auth |
| `email` | `VARCHAR` | `UNIQUE`, `NOT NULL` | Correo electrónico del usuario |
| `plan_tier` | `plan_tier` | `NOT NULL`, `DEFAULT 'FREE'` | Nivel de plan: `FREE`, `PRO` o `AGENCY` |
| `telegram_chat_id` | `VARCHAR` | `NULL` | Identificador de chat para alertas de Telegram |
| `language` | `CHAR(2)` | `NOT NULL`, `DEFAULT 'es'`, `CHECK (language IN ('es','en'))` | Preferencia de idioma (`es` / `en`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Alta del usuario (campo de soporte) |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Última modificación (campo de soporte) |

### `monitors`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `UUID` | PK, `DEFAULT gen_random_uuid()` | Identificador único del monitor |
| `user_id` | `UUID` | FK → `users.id` `ON DELETE CASCADE`, `NOT NULL` | Propietario del monitor |
| `url` | `TEXT` | `NOT NULL`, hasta 2048 caracteres | URL del producto competidor (normalizada, sin `.json`) |
| `title` | `VARCHAR` | `NOT NULL`, hasta 200 | Nombre del producto detectado |
| `is_shopify` | `BOOLEAN` | `NOT NULL`, `DEFAULT false` | Indica uso de lectura nativa JSON en Shopify |
| `css_selector` | `TEXT` | `NULL`, hasta 1000 | Selector CSS de respaldo para sitios no Shopify |
| `alert_rule` | `alert_rule` | `NOT NULL` | Regla: `ANY`, `PRICE_DROP` o `STOCK` |
| `last_value` | `VARCHAR` | `NOT NULL`, hasta 200 | Último precio o estado de stock registrado |
| `last_checked_at` | `TIMESTAMPTZ` | `NULL` | Fecha/hora de la última revisión exitosa |
| `interval_hours` | `INT` | `NOT NULL`, `CHECK (interval_hours IN (1,6,24))` | Frecuencia de revisión en horas |
| `status` | `monitor_status` | `NOT NULL`, `DEFAULT 'ACTIVE'` | Estado: `ACTIVE`, `PAUSED` o `ERROR` |
| `failed_attempts` | `INT` | `NOT NULL`, `DEFAULT 0` | Fallos seguidos de lectura; vuelve a 0 al salir de `ERROR` (campo de soporte, DEC-017) |
| `attempted_at` | `TIMESTAMPTZ` | `NULL` | Cuándo empezó el último intento de lectura: reserva el monitor, limita «Revisar ahora» y solo ese intento puede guardar (campo de soporte, `DEC-063`) |
| `retry_at` | `TIMESTAMPTZ` | `NULL` | Próximo reintento automático; `NULL` en `ERROR` significa que hace falta el usuario (campo de soporte, DEC-017) |
| `photo` | `TEXT` | `NULL`, `CHECK`: JPEG incrustado (`data:image/jpeg;base64,…`) de hasta 40 000 caracteres | Foto que sube la persona para reconocer el producto (campo de soporte, DEC-048) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Alta del monitor (campo de soporte) |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Última modificación (campo de soporte) |

### `history`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `UUID` | PK, `DEFAULT gen_random_uuid()` | Identificador del registro histórico |
| `monitor_id` | `UUID` | FK → `monitors.id` `ON DELETE CASCADE`, `NOT NULL` | Monitor al que pertenece el dato |
| `value` | `VARCHAR` | `NOT NULL` | Valor capturado en ese instante |
| `recorded_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Marca de tiempo de la captura |

### `webhook_events` (extensión mínima por caso borde 3)

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `event_id` | `TEXT` | PK | Identificador del evento del MoR |
| `provider` | `TEXT` | `NOT NULL` | Proveedor de cobro (p. ej. `polar`, `lemonsqueezy`, `paddle`) |
| `event_type` | `TEXT` | `NULL` | Tipo de evento normalizado (`subscription.created`, etc.) |
| `received_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT NOW()` | Primer intento recibido |
| `processed_at` | `TIMESTAMPTZ` | `NULL` | Momento en que se aplicó el efecto |

## Índices

| Índice | Tabla | Uso |
|---|---|---|
| `monitors_user_id_status_idx` | `monitors(user_id, status)` | Listar monitores del usuario y contar activos para cuota |
| `monitors_due_idx` | `monitors(status, last_checked_at)` | Motor de revisión: monitores `ACTIVE` vencidos |
| `monitors_retry_idx` | `monitors(retry_at)` parcial | Motor de revisión: monitores en `ERROR` con reintento pendiente |
| `monitors_no_duplicates_idx` | `monitors(user_id, md5(url, css_selector))` único parcial | El mismo dato de una página, una sola vez (`DEC-060`) |
| `history_monitor_recorded_idx` | `history(monitor_id, recorded_at DESC)` | Historial y gráficas del panel |
| `history_recorded_at_idx` | `history(recorded_at)` | Retención/limpieza opcional |

## Reglas de integridad derivadas

1. **Cuota por plan:** un trigger `BEFORE INSERT OR UPDATE` sobre `monitors` comprueba la cuota solo al crear, activar o cambiar la frecuencia:
   - que `interval_hours` no sea menor que el mínimo del plan del usuario;
   - que al activar un monitor (`status = 'ACTIVE'`) el número de monitores activos no supere el máximo del plan. Bloquea la fila del usuario para que dos altas simultáneas no superen el límite.

   Al cambiar `plan_tier`, el trigger `users_apply_plan_limits` ajusta la frecuencia y pausa los sobrantes.
2. **Aislamiento multi-tenant:** `user_id` es siempre el propietario; todas las consultas de usuario filtran por `auth.uid()` vía RLS.
3. **Historial inmutable para el usuario:** el cliente puede leer su historial, pero solo insertan el motor (service role) y dos RPC: `create_monitor`, que guarda el monitor y su historial inicial en una transacción, y `reselect_monitor`, que cambia `css_selector`, regla y valor, reactiva el que estaba en `ERROR` (cuenta para la cuota) y anota el valor si es distinto.
4. **Borrado en cascada:** eliminar un usuario elimina sus monitores; eliminar un monitor elimina su historial.
5. **Idempotencia de cobros:** `webhook_events.event_id` es PK; la RPC `apply_subscription_event` registra el evento, cambia `plan_tier` y marca `processed_at` en una sola transacción.
6. **Columnas que escribe el cliente:** en `users`, solo `language`; en `monitors`, solo `title`, `alert_rule`, `interval_hours`, `status` y `photo`. `email` se sincroniza desde Auth, `telegram_chat_id` lo escribe el servidor tras verificar el código, `plan_tier` lo cambia el webhook y las lecturas (`last_value`, `last_checked_at`, `attempted_at`, `css_selector`, reintentos) las escribe el servidor.

## Políticas RLS

| Tabla | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `users` | propia fila | solo trigger `handle_new_user` / service role | propia fila, solo `language` | solo service role (cascada de Auth) |
| `monitors` | propios (`user_id = auth.uid()`) | solo RPC `create_monitor` | propios, columnas `title`, `alert_rule`, `interval_hours`, `status`, `photo` | propios |
| `history` | historial de monitores propios; en `FREE`, los últimos 30 días | solo service role | solo service role | solo service role (o cascada) |
| `webhook_events` | solo service role | solo service role | solo service role | solo service role |

El motor de revisión y el webhook usan `SUPABASE_SERVICE_ROLE_KEY`, por lo que omiten RLS. La clave nunca se expone en la extensión ni en el panel.

## DDL

El esquema completo, enums, índices, trigger de alta de usuario, trigger de cuotas y políticas RLS están en:

- [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql)
- [`supabase/migrations/0002_harden_quotas_and_permissions.sql`](../supabase/migrations/0002_harden_quotas_and_permissions.sql): cuotas, permisos, reintentos y RPC
- [`supabase/migrations/0003_tune_policies_and_functions.sql`](../supabase/migrations/0003_tune_policies_and_functions.sql): RLS que resuelve el usuario una vez por consulta (`(select auth.uid())`) y `search_path` fijo en todas las funciones. Las políticas y funciones nuevas siguen la misma forma; una prueba lo comprueba
- [`supabase/migrations/0007_limit_free_history.sql`](../supabase/migrations/0007_limit_free_history.sql): historial visible según el plan (`DEC-042`). **Probada en local; en producción, pendiente de que Miguel la autorice**
- [`supabase/migrations/0008_add_monitor_photo.sql`](../supabase/migrations/0008_add_monitor_photo.sql): foto del producto (`DEC-048`). **Mismo estado que la `0007`**

### Historial visible

- `history_cutoff()` da la fecha desde la que puede leer quien consulta. La usan la política de `history` y la RPC; los días por plan están en `plan_history_days`.
- `monitor_history(monitor, días)` es lo que lee el panel, para un monitor o para todos. Como `history` solo guarda cambios, añade el valor que ya regía al empezar el plazo, con `carried = true` y la fecha de ese comienzo. La fecha real no sale de la base.
- No se borra nada: al subir de plan vuelve a verse todo.

## Extensiones previstas (fuera del MVP inicial)

| Extensión | Motivo | Propuesta |
|---|---|---|
| `workspace_members` | El plan `AGENCY` incluye «acceso para 3 usuarios» y el modelo base no lo contempla | Tabla `(workspace_id, user_id, role)` con RLS por pertenencia; monitores pasan a pertenecer a un workspace. Diseñar antes de vender `AGENCY` |
| `alert_deliveries` | Auditoría de envíos y reintentos | `(id, monitor_id, channel, status, error, sent_at)` |
| `monitor_variants` | Monitorizar variantes específicas de Shopify | Guardar `variant_id` y `variant_title` en `monitors` |
| Retención de historial | Crecimiento indefinido en plan `FREE` | Política de retención de 30 días para `FREE`, completa para `PRO`/`AGENCY` (alineado con el plan) |

## Consultas clave

```sql
-- Monitores vencidos para el motor: claim_due_monitors, en la migración 0010
select * from public.claim_due_monitors(5);

-- Conteo de monitores activos para cuota
select count(*)
from public.monitors
where user_id = $1 and status = 'ACTIVE';

-- Historial de un monitor para el panel
select value, recorded_at
from public.history
where monitor_id = $1
order by recorded_at desc;
```

## Lista de espera

Tabla `waitlist`, de la landing ([`14`](14-landing-lista-de-espera.md), `0004_waitlist.sql`). No se relaciona con `users`. **Decisión derivada** de `DEC-023` y `DEC-024`.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `uuid` | Clave primaria |
| `email` | `varchar(254)` | Único, en minúsculas |
| `language` | `char(2)` | `es` o `en` |
| `signup_token` | `uuid` | Lo genera el navegador; permite añadir el teléfono tras el alta |
| `phone` | `varchar(16)` | Opcional, en formato E.164 |
| `whatsapp_consent_at` | `timestamptz` | Obligatorio si hay teléfono |
| `created_at` | `timestamptz` | Alta |

RLS activa y sin políticas: `anon` y `authenticated` no leen ni escriben la tabla. Solo ejecutan dos funciones `security definer`:

- `join_waitlist(email, language, token)`: devuelve `true` si el correo se apunta con ese token y `false` si ya estaba, sin cambiar nada (`DEC-035`, `0006_report_repeated_signup.sql`).
- `add_waitlist_phone(token, phone, consent)`: exige permiso, no sobrescribe un teléfono guardado y no avisa si el token no existe.

`join_waitlist` admite 30 altas por hora desde una misma red (la dirección IPv4 o el bloque /64 en IPv6) y después responde 429 (`DEC-032`, `0005_limit_waitlist_signups.sql`). La tabla `waitlist_attempts` guarda la red y la hora, sin relación con el correo, y una tarea de `pg_cron` borra cada hora las de más de una hora. La dirección sale de `cf-connecting-ip`; sin esa cabecera, como en local, no se limita.

## Retención y privacidad

- Los datos mínimos personales son: email, idioma, `telegram_chat_id` y monitores.
- El email se usa para autenticación, alertas y facturación (esta última la gestiona el MoR).
- No se almacenan contraseñas, datos de pago ni contenido completo de las páginas.
- La lista de espera guarda correo, idioma y, si la persona lo añade, teléfono y fecha del permiso. Los plazos están en la política de privacidad ([`es`](../landing/src/privacy/es.md), [`en`](../landing/src/privacy/en.md)); el borrado se hace a mano.
- Al eliminar la cuenta se eliminan `users`, `monitors` e `history` en cascada.
