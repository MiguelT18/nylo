# 03 — Arquitectura técnica

## Visión general

Nylo se construye con **TypeScript + React + Vite (Manifest V3)** y **Supabase** para maximizar la velocidad de desarrollo asistido por IA y la compatibilidad nativa con las APIs del navegador. El PDF descarta lenguajes experimentales o de nicho para el MVP para evitar fricción en el empaquetado, falta de SDKs y tiempo perdido en depuración de bajo nivel.

Arquitectura **serverless**, multi-tenant lógico (aislamiento por `user_id` + RLS) y de costo marginal mínimo.

## Capas del sistema

| Capa | Tecnología | Función principal | Directorio |
|---|---|---|---|
| Frontend | React + TypeScript + Vite (MV3) | Popup, selector visual (Content Script), comunicación con API | `extension/` |
| Backend y datos | Supabase (Auth + PostgreSQL) | Sesiones Google/Magic Link, tablas y políticas RLS | `supabase/migrations/` |
| Motor de revisión | Supabase Edge Functions (alternativa: Cloudflare Workers) | Cron periódico para verificar precios y stock | `supabase/functions/check-monitors/` |
| Sistema de alertas | Bot de Telegram + Resend | Notificaciones instantáneas en móvil y respaldo por correo | `supabase/functions/_shared/alerts/` |
| Panel web | React + TypeScript + Vite en Vercel | Historial, gráficas simples y exportación CSV | `dashboard/` |
| Landing pública | Astro ([ADR 0006](adr/0006-landing-en-astro.md)) | Lista de espera | `landing/` (T-011) |
| Cobros globales | Merchant of Record (MoR) | Suscripciones recurrentes e impuestos internacionales | `supabase/functions/mor-webhook/` |
| Dominio compartido | TypeScript puro | Normalización de precios, reglas de alerta, cuotas, tipos | `packages/shared/` |

## Diagrama de contexto

```mermaid
flowchart LR
    U["Usuario<br/>(vendedor / agencia)"]
    EXT["Extensión Chrome MV3<br/>React + TS"]
    WEB["Panel Web<br/>Vercel"]
    SUPA["Supabase<br/>Auth + PostgreSQL + RLS"]
    CRON["Motor de revisión<br/>Edge Function / Worker"]
    TARGET["Tiendas competidoras<br/>(Shopify / HTML)"]
    TG["Telegram Bot API"]
    MAIL["Resend (Email)"]
    MOR["Merchant of Record"]

    U --> EXT
    U --> WEB
    EXT -->|"Auth + CRUD monitores"| SUPA
    WEB -->|"Auth + lectura historial"| SUPA
    CRON -->|"monitores ACTIVE"| SUPA
    CRON -->|"fetch JSON / HTML"| TARGET
    CRON -->|"history + estado"| SUPA
    CRON -->|"alertas"| TG
    CRON -->|"alertas"| MAIL
    MOR -->|"webhook suscripciones"| SUPA
    U -.->|"gestiona suscripción"| MOR
```

## Diagrama de componentes

```mermaid
flowchart TB
    subgraph Extension["extension/"]
        POPUP["Popup React<br/>src/popup"]
        CONTENT["Content Script<br/>src/content: selector + extractor"]
        SW["Service Worker<br/>src/background"]
        EI18N["i18n es/en"]
        ELIB["lib: supabase client, mensajería"]
    end

    subgraph Shared["packages/shared/"]
        PRICE["pricing/normalize"]
        ALERT["alerts/evaluate"]
        PLANS["plans/limits"]
        SHOP["shopify/detect + parse"]
        TYPES["types/"]
    end

    subgraph Supabase["supabase/"]
        AUTH["Supabase Auth<br/>Google + Magic Link"]
        DB[("PostgreSQL<br/>users, monitors, history,<br/>webhook_events")]
        RLS["Políticas RLS"]
        CHECK["check-monitors<br/>(cron horario)"]
        HOOK["mor-webhook"]
        ALS["_shared/alerts<br/>Telegram + Resend"]
        SHP["_shared/shopify<br/>fetch JSON/HTML"]
    end

    subgraph Dashboard["dashboard/"]
        PAGES["Páginas:<br/>Login, Monitores,<br/>Historial, Facturación"]
    end

    POPUP --> ELIB
    POPUP --> EI18N
    SW --> ELIB
    CONTENT <-->|"chrome.runtime / tabs"| SW
    POPUP <-->|"mensajes"| SW
    ELIB --> AUTH
    ELIB --> DB
    PAGES --> AUTH
    PAGES --> DB
    CHECK --> DB
    CHECK --> SHP
    CHECK --> ALS
    CHECK --> PRICE
    CHECK --> ALERT
    CHECK --> PLANS
    HOOK --> DB
    CHECK --> SHOP
    SHOP --> TYPES
    AUTH --> DB
    DB --- RLS
    ALS --> TG2["Telegram"]
    ALS --> MAIL2["Resend"]
```

## Componentes y responsabilidades

### 1. Extensión (`extension/`)

| Componente | Responsabilidad | Requisitos |
|---|---|---|
| **Popup** (`src/popup/`) | Login (Google/Magic Link), formulario «Añadir monitor», lista de monitores con estado y última revisión, acciones pausar/reanudar/eliminar/editar frecuencia, botón «Revisar ahora», selector de idioma | RF-01, RF-04, RF-06, RNF-02, RNF-03 |
| **Content Script** (`src/content/`) | Selector visual: resalta, lee el valor, crea el selector CSS único y pide confirmar. Vive en una raíz cerrada (shadow DOM) y solo entra en la página cuando la persona lo pide (`DEC-058`) | RF-03 |
| **Página de acceso** (`auth.html`, `src/auth/`) | Recibe el enlace del correo, canjea el código (PKCE) y guarda la sesión en `chrome.storage.local`. Es el único archivo accesible desde la web, y no se puede incrustar (`DEC-036`) | RF-01 |
| **Service Worker** (`src/background/`) | Guarda lo elegido con la sesión de la persona: la página nunca la ve, y solo se acepta la dirección de la pestaña que lo envía | RF-01, RF-04 |
| **i18n** (`src/i18n/`) | Diccionarios JSON `es.json` y `en.json` | RNF-03 |
| **lib** (`src/lib/`) | Cliente Supabase, almacenamiento de la sesión, helpers de mensajería y URL | RNF-01 |

**Manifest V3 (MVP):** `manifest_version: 3`, `action.default_popup`, `background.service_worker` (ES module) y permisos `storage`, `activeTab` y `scripting`. Sin `host_permissions` ni `content_scripts`: el selector se pone con `scripting.executeScript` en la pestaña abierta (`DEC-058`). Sin scripts remotos (CSP de MV3).

### 2. Dominio compartido (`packages/shared/`)

Lógica pura y sin dependencias del navegador, reutilizada por extensión, panel y Edge Functions (se replica o empaqueta para Deno según el runtime):

- `pricing/normalize-price.ts` — normalización de precios internacionales.
- `alerts/evaluate-alert.ts` — reglas `ANY`, `PRICE_DROP`, `STOCK`.
- `readings/element-text.ts` — el texto de un elemento, igual al elegirlo que al revisarlo; separa los céntimos sueltos (`DEC-059`).
- `readings/page-url.ts` — la dirección que se guarda, sin fragmento ni parámetros de campaña.
- `readings/read-value.ts` — qué dice un valor guardado: precio, stock o «no lo sé» (`DEC-039`).
- `plans/limits.ts` — límites de monitores y frecuencia por plan.
- `shopify/detect.ts` — normalización de URL, detección y parseo de producto.
- `types/` — tipos `PlanTier`, `MonitorStatus`, `AlertRule`, `Monitor`, `HistoryEntry`, `User`.

**Sesión compartida (`packages/session/`):** envío del enlace mágico, canje del código y lectura de la cuenta. La usan la extensión y el panel, cada uno con su almacén y su página de vuelta (`DEC-040`).

### 3. Supabase (`supabase/`)

| Componente | Responsabilidad |
|---|---|
| **Auth** | Google OAuth + Magic Link; emite JWT con `sub` = `auth.users.id` |
| **PostgreSQL** | Tablas `users`, `monitors`, `history`, `webhook_events`; enums; índices |
| **RLS** | Cada usuario solo accede a sus filas y solo escribe las columnas permitidas; el motor usa `service_role` |
| **Trigger `handle_new_user`** | Crea la fila `public.users` al registrarse en Auth |
| **`check-monitors`** | Cron horario; selecciona monitores vencidos, extrae valor, compara, inserta historial y llama a alertas |
| **`mor-webhook`** | Verifica firma del MoR, registra `event_id` de forma idempotente y actualiza `plan_tier` |
| **`_shared/alerts`** | Construcción del mensaje y envío a Telegram y Resend |
| **`_shared/shopify`** | Fetch JSON `/products/[handle].json`, fallback HTML con selector CSS |

### 4. Panel web (`dashboard/`)

Aplicación React + TypeScript + Vite desplegada en **Vercel**. Reutiliza Supabase Auth y muestra:

- Login (Google/Magic Link).
- Lista y gestión de monitores (mismas operaciones que el popup).
- Historial por monitor con gráfica simple y exportación **CSV** (plan Pro en adelante).
- Estado de suscripción y enlace al portal del MoR.
- Selector de idioma `es`/`en`.

### 5. Servicios externos

| Servicio | Uso | Notas |
|---|---|---|
| **Merchant of Record** | Suscripciones, impuestos, facturación global | Webhook firmado; `event_id` idempotente; proveedor agnóstico vía `MOR_PROVIDER` |
| **Telegram Bot API** | Alertas instantáneas (Pro/Agency) | Requiere `users.telegram_chat_id` y token del bot en servidor |
| **Resend** | Email transaccional y alertas | Remitente verificado; plan Free solo email |
| **Vercel** | Hosting del panel web | Variables `VITE_*` públicas |

## Flujos principales

### P1 — Alta y validación de un monitor

```mermaid
sequenceDiagram
    actor U as Usuario
    participant P as Popup / Panel
    participant DB as Supabase
    participant S as Shopify / Tienda
    participant CS as Content Script

    U->>P: Añadir monitor (URL)
    P->>DB: Leer plan_tier y contar monitores activos
    alt Límite alcanzado
        DB-->>P: conteo >= límite
        P-->>U: "Has alcanzado el límite de tu plan. Actualiza a Pro."
    else Dentro del límite
        P->>S: GET URL (o /products/[handle].json)
        alt JSON Shopify válido (HTTP 200)
            S-->>P: product {title, variants}
            P->>DB: RPC create_monitor (is_shopify=true): monitor + historial inicial
            P-->>U: Confirmación visual
        else No Shopify o sin JSON
            P->>CS: Activar selector visual
            U->>CS: Clic en elemento
            CS-->>P: css_selector único + valor visible
            P->>DB: RPC create_monitor (css_selector): monitor + historial inicial
            P-->>U: Confirmación visual
        end
    end
```

### P2/P3 — Revisión periódica y alertas

```mermaid
sequenceDiagram
    participant Cron as check-monitors (cada hora)
    participant DB as PostgreSQL
    participant Store as Tienda
    participant Shared as packages/shared
    participant Alert as Telegram / Resend

    Cron->>DB: SELECT monitores ACTIVE vencidos y ERROR con retry_at cumplido
    loop Cada monitor
        alt is_shopify
            Cron->>Store: GET URL + ".json"
        else Otro
            Cron->>Store: GET HTML y aplicar css_selector
        end
        alt Extracción falla
            Cron->>DB: UPDATE status = 'ERROR', failed_attempts, retry_at
        else Extracción correcta
            Cron->>Shared: Normalizar precio / evaluar regla
            alt Valor nuevo != last_value
                Cron->>DB: INSERT history (monitor_id, valor_nuevo, NOW)
                alt Regla se cumple
                    Cron->>DB: Leer usuario (email, telegram_chat_id, plan)
                    Cron->>Alert: Enviar Telegram (si aplica) y email
                end
                Cron->>DB: UPDATE last_value = valor_nuevo
            end
            Cron->>DB: UPDATE last_checked_at = NOW, status = 'ACTIVE'
        end
    end
```

## Seguridad

| Área | Medida |
|---|---|
| Autenticación | Supabase Auth (OAuth/PKCE, Magic Link); sin contraseñas |
| Autorización | RLS en todas las tablas; `auth.uid() = user_id` para monitores e historial |
| Motor de revisión | Usa `SUPABASE_SERVICE_ROLE_KEY` solo en el servidor; nunca llega al cliente |
| Webhooks MoR | Verificación de firma; registro de `event_id` antes de modificar `plan_tier` |
| Secretos | Variables de entorno de Edge Functions/Vercel; `.env` ignorado; rotación de `CRON_SECRET`, tokens Telegram/Resend y secreto MoR |
| Extensión | Permisos mínimos, sin scripts remotos, CSP MV3, sesión en `chrome.storage.local` |
| Contenido de terceros | El content script solo lee el DOM cuando el usuario activa el selector; no inyecta código remoto |
| Datos personales | Solo email, idioma, chat de Telegram y monitores; política de privacidad pública para Chrome Web Store |

## Escalabilidad y costo (RNF-04)

- **Cron horario es the techo de carga:** una sola ejecución selecciona monitores vencidos con índice `(status, last_checked_at)` y procesa en lotes (`REVIEW_BATCH_SIZE`).
- **Serverless:** Supabase Edge Functions (Deno) o Cloudflare Workers (alternativa) tienen capa gratuita; Vercel Hobby/Pro para el panel; Supabase Free para validación inicial.
- **Cuotas por plan:** limitan el número de monitores y la frecuencia mínima,principal palanca de costo.
- **Sin servidores dedicados ni contenedores** en la etapa de validación.
- **Riesgo de costo:** tiendas lentas o fetch colgado; mitigación con timeout (`FETCH_TIMEOUT_MS`) y límite de lotes.

## Alternativas consideradas

| Decisión | Opción elegida | Alternativas | Motivo |
|---|---|---|---|
| Frontend extensión | React + TS + Vite MV3 | Svelte, vanilla JS, WXT/Plasmo | Ecosistema, SDKs, familiaridad y velocidad asistida por IA; el PDF fija React |
| Motor de revisión | Supabase Edge Function programada | Cloudflare Workers + Cron Triggers, Vercel Cron | Menos servicios y secretos en un solo lugar; Workers queda como plan B |
| Base de datos | Supabase PostgreSQL + RLS | Firebase, PlanetScale | Auth integrado, SQL y RLS; exigido por el PDF |
| Email | Resend | SendGrid, SES | Integración simple, buena entregabilidad en MVP |
| Cobros | Merchant of Record | Stripe + impuestos propios | El PDF exige resolver impuestos internacionales sin fricción administrativa |
| Panel web | Vercel | Netlify, Cloudflare Pages | Despliegue trivial de Vite; fijado por el PDF |

Las decisiones detalladas están en [`docs/adr/`](adr/).

## Relación con el árbol de directorios

```text
extension/        → Frontend MV3 (popup, content script, background, i18n)
dashboard/        → Panel web Vercel
landing/          → Landing pública en Astro (T-011)
packages/shared/  → Lógica pura de dominio reutilizable
packages/session/ → Acceso con enlace mágico para extensión y panel
supabase/         → Migraciones SQL, RLS, Edge Functions y pruebas de backend
docs/             → Esta documentación y ADRs
scripts/          → Automatización local/CI
.github/          → CI
```

## Riesgos técnicos y mitigaciones

### Lectura automática de tiendas Shopify

**Sin resolver (2026-12-31).** RF-02 y el motor de revisión suponen que `/products/[handle].json` se puede consultar libremente. Ya no es así:

- **Límite técnico:** desde el 2026-05-30, Shopify aplica [límites más estrictos](https://shopify.dev/changelog/posts/bots-and-agents-should-identify-themselves-via-web-bot-auth) a los programas que no firman sus consultas con Web Bot Auth. En nuestra prueba, las tiendas respondieron 429 también de una en una y con espera. Hay un registro para subir el límite.
- **Límite de uso:** las [condiciones de la API](https://www.shopify.com/legal/api-terms) (2026-10-07) prohíben la recogida sistemática o automatizada de datos y crear índices de productos. Según [personal de Shopify](https://community.shopify.dev/t/can-a-deal-aggregator-register-for-web-bot-auth-under-the-api-terms/39291), se aplican también a la Ajax API, que no pide acceso, y registrarse no autoriza el uso: hay que pedir autorización por escrito.

- **Autorización pedida (2026-12-31):** el soporte de Partners (ticket 73370042) nos derivó a `legal@shopify.com`, y Miguel envió allí la consulta ese día. No han dado ni negado el permiso, y no hay plazo.
- **Compromiso de Nylo:** en ese correo se dijo que Nylo no leerá tiendas Shopify de forma automática hasta tener respuesta. **No se les hace ninguna petición, tampoco de prueba**, y no se envía el formulario de registro del rastreador.
- **Por revisar:** al crear la cuenta de Partner, Miguel aceptó su acuerdo. La sección 2.5.10 limita el acceso a tiendas de comerciantes a trabajos autorizados. No se ha analizado qué supone para Nylo; hace falta una revisión legal.

No se simula un navegador ni se rotan direcciones para evitar el límite. Las alternativas están en `IDEA-015` ([ideas](ideas-y-propuestas.md)).


| Riesgo | Mitigación |
|---|---|
| Cambios de DOM o bloqueo de `.json` | Fallback automático, estado `ERROR`, botón de reselección, alerta al usuario |
| Límite de timeout de Edge Function con muchos monitores | Procesamiento en lotes y filtro por `interval_hours`; división por cliente si crece |
| Fetch a tiendas con TLS/rate limit | Timeout, user-agent identificable, reintentos acotados y backoff |
| Sesión de extensión caducada | Refresco automático y reautenticación sin perder el flujo |
| Webhooks duplicados | Tabla `webhook_events` + transacción idempotente |
| Dependencia de proveedor MoR | Interfaz de webhook agnóstica y mapeo de planes en un módulo |
