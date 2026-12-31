# Nylo — Monitor de Precios y Stock para E-commerce (Extensión Chrome B2B)

Micro-SaaS B2B con suscripción recurrente que permite a vendedores de Shopify, e-commerce y agencias monitorizar el precio y el stock de sus competidores con un clic y recibir alertas fiables por Telegram o correo electrónico.

> **Estado:** documentación técnica completa y scaffold Vite + React + TypeScript mínimo para panel y extensión. Las funcionalidades del MVP se implementan desde la Semana 1 del [plan de ejecución](docs/10-plan-de-ejecucion.md).
>
> **Nombre de trabajo:** `Nylo` (tomado del directorio del repositorio). El documento fuente propone como alternativas de marca: Zeko, Lumo, Kiro, Vexi, Zapi, Rivo, PinPrice y RivalPing.

Documento fuente: [Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf](./docs/fuente/Documentación%20Técnica%20y%20Plan%20de%20Ejecución%20-%20Extensión%20Monitor%20E-com%20B2B.pdf).

## Qué hace el producto

- **Una sola tarea impecable:** seleccionar el precio o stock de un competidor en 1 clic y recibir una alerta cuando cambie.
- **Detección nativa de Shopify:** lee `/products/[handle].json` para obtener título, precio exacto, variantes y disponibilidad.
- **Selector visual de respaldo:** para tiendas que no son Shopify, resalta elementos del DOM y guarda un selector CSS único.
- **Alertas:** Telegram (instantáneas) y email (Resend), según regla `ANY`, `PRICE_DROP` o `STOCK`.
- **Transparencia operativa:** estado `ACTIVE`, `PAUSED` o `ERROR` y marca temporal de la última revisión exitosa, con botón «Revisar ahora».
- **Cero fricción de acceso:** solo Google OAuth o Magic Link mediante Supabase Auth.
- **Multiidioma:** español (`es`) e inglés (`en`) mediante diccionarios JSON.

## Stack

| Capa | Tecnología | Función |
|---|---|---|
| Frontend | React + TypeScript + Vite (Manifest V3) | Popup, selector visual (Content Script) y comunicación con la API |
| Backend y datos | Supabase (Auth + PostgreSQL + RLS) | Sesiones Google/Magic Link, tablas y políticas de seguridad |
| Motor de revisión | Supabase Edge Functions (alternativa: Cloudflare Workers) | Cron horario para verificar precios y stock |
| Alertas | Bot de Telegram + Resend | Notificaciones instantáneas y respaldo por email |
| Panel web | React + TypeScript + Vite en Vercel | Historial, gráficas simples y exportación CSV |
| Landing pública | Astro | Lista de espera (aún sin crear) |
| Cobros | Merchant of Record (MoR) | Suscripciones recurrentes e impuestos internacionales |

## Planes

| Plan | Precio | Monitores | Frecuencia mínima | Características |
|---|---|---|---|---|
| Gratis | $0 USD/mes | 3 | 24 h | Alertas por email |
| Pro | $19 USD/mes | 30 | 6 h | Telegram instantáneo, historial completo, exportación CSV |
| Agencia | $49 USD/mes | 150 | 1 h | Múltiples alertas y acceso para 3 usuarios |

Detalle completo en [Planes y cuotas](docs/08-planes-y-cuotas.md).

## Árbol de directorios

```text
nylo/
├── README.md
├── package.json                    # workspaces y scripts raíz
├── pnpm-lock.yaml
├── tsconfig.base.json              # TypeScript estricto compartido
├── vitest.config.ts
├── .oxlintrc.json
├── CHANGELOG.md
├── .githooks/                      # commit-msg y pre-commit
├── .env.example
├── .gitignore
├── docs/
│   ├── fuente/
│   │   └── Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf
│   ├── README.md
│   ├── 01-vision-y-estrategia.md
│   ├── 02-requisitos.md
│   ├── 03-arquitectura.md
│   ├── 04-modelo-de-datos.md
│   ├── 05-procesos-de-negocio.md
│   ├── 06-logica-precios-y-alertas.md
│   ├── 07-casos-borde.md
│   ├── 08-planes-y-cuotas.md
│   ├── 09-internacionalizacion.md
│   ├── 10-plan-de-ejecucion.md
│   ├── 11-pruebas-y-validacion.md
│   ├── 12-despliegue-y-operacion.md
│   ├── 13-identidad-y-go-to-market.md
│   ├── trazabilidad.md
│   ├── estado.md
│   ├── tablero.md
│   ├── decisiones.md
│   ├── ideas-y-propuestas.md
│   └── adr/
│       ├── 0001-stack-tecnologico.md
│       ├── 0002-arquitectura-serverless-supabase.md
│       ├── 0003-lectura-nativa-shopify-y-selector-respaldo.md
│       ├── 0004-motor-de-revision-cron.md
│       └── 0005-idempotencia-webhooks-mor.md
├── extension/                      # Extensión Chrome/Brave/Opera (MV3)
│   ├── README.md
│   ├── index.html                  # Entrada del popup
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts              # Dev en :5181; build MV3 a dist/
│   ├── public/
│   │   ├── manifest.json           # Manifest V3 mínimo (popup)
│   │   └── icons/                  # Iconos de la extensión
│   ├── src/
│   │   ├── popup/                  # UI React del popup
│   │   │   └── components/
│   │   ├── content/                # Content Script: selector visual y extracción DOM
│   │   ├── background/             # Service Worker: alarmas, mensajes, sesión
│   │   ├── i18n/                   # Diccionarios es.json / en.json
│   │   └── lib/                    # Cliente Supabase, mensajería, almacenamiento
│   └── tests/                      # Pruebas unitarias y de integración
├── landing/                        # Lista de espera en Astro
├── dashboard/                      # Panel web (Vercel)
│   ├── README.md
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts              # Dev en :5180; build a dist/
│   ├── public/
│   ├── src/
│   │   ├── pages/                  # Login, monitores, historial, facturación
│   │   ├── components/
│   │   ├── i18n/                   # Diccionarios es.json / en.json
│   │   └── lib/
│   └── tests/
├── packages/
│   └── shared/                     # Lógica de dominio compartida (TypeScript)
│       ├── README.md
│       ├── package.json
│       ├── tsconfig.json
│       ├── src/
│       │   ├── pricing/            # Normalización de precios internacionales
│       │   ├── alerts/             # Evaluación de reglas ANY / PRICE_DROP / STOCK
│       │   ├── plans/              # Límites y cuotas por plan
│       │   ├── shopify/            # Detección de URL y parseo de producto Shopify
│       │   └── types/              # Tipos de dominio
│       └── tests/
├── supabase/
│   ├── README.md
│   ├── config.jsonc                # Entorno local
│   ├── migrations/
│   │   ├── 0001_init.sql           # Esquema, enums, índices, trigger y RLS
│   │   ├── 0002_harden_quotas_and_permissions.sql
│   │   └── 0003_tune_policies_and_functions.sql
│   ├── functions/
│   │   ├── README.md
│   │   ├── check-monitors/         # Motor de revisión P2 (cron horario)
│   │   ├── mor-webhook/            # Webhook del MoR con idempotencia
│   │   └── _shared/
│   │       ├── alerts/             # Telegram y Resend
│   │       └── shopify/            # Fetch y fallback HTML/CSS
│   └── tests/
├── scripts/                        # Scripts de validación, seed y operación
│   ├── auth-local.sh               # Enciende Auth en local para probar el acceso
│   ├── check-session.ts            # Hook Stop: avisa de trabajo sin confirmar o subir
│   ├── commit-message.ts           # Valida Conventional Commits
│   ├── pre-commit.ts               # Comprobaciones antes de cada commit
│   ├── tests/                      # Pruebas de hooks y versión
│   └── verify-docs.py              # Verifica i18n, enlaces, SQL base y PDF fuente
└── .github/
    └── workflows/ci.yml            # CI: lint, tipos, pruebas, build y docs
```

## Desarrollo local

Requisitos: Node.js 24.2 o superior y pnpm. Desde la raíz:

```sh
pnpm install
pnpm dev                # panel: http://localhost:5180
pnpm dev:extension  # vista previa del popup: http://localhost:5181
pnpm dev:landing    # landing: http://localhost:5182
pnpm test
pnpm test:db        # migraciones en Supabase local; ver supabase/README.md
pnpm lint
pnpm typecheck
pnpm build              # dashboard/dist y extension/dist
python scripts/verify-docs.py
```

- `pnpm dev:extension` sirve el popup como página web; para probarlo como extensión, ejecuta `pnpm build` y carga `extension/dist` en `chrome://extensions`, `brave://extensions` u `opera://extensions` (modo desarrollador).
- `pnpm install` activa los hooks de Git de `.githooks/`; la CI repite las mismas comprobaciones en GitHub.
- La extensión todavía no tiene login, selector ni service worker; el panel solo muestra el placeholder visual y los textos base de i18n.

## Documentación

| Documento | Contenido |
|---|---|
| [Índice de documentación](docs/README.md) | Mapa de lectura y convenciones |
| [Visión y estrategia](docs/01-vision-y-estrategia.md) | Problema, propuesta de valor, ventajas competitivas y actores |
| [Requisitos](docs/02-requisitos.md) | RF-01 a RF-06, RNF-01 a RNF-04 y criterios de aceptación |
| [Arquitectura](docs/03-arquitectura.md) | Componentes, diagramas, flujos, seguridad y decisiones |
| [Modelo de datos](docs/04-modelo-de-datos.md) | Entidades, diccionario, DDL, RLS e idempotencia |
| [Procesos de negocio](docs/05-procesos-de-negocio.md) | P1 alta/validación, P2 evaluación periódica, P3 alertas |
| [Lógica de precios y alertas](docs/06-logica-precios-y-alertas.md) | Pseudocódigo, normalización y reglas de disparo |
| [Casos borde](docs/07-casos-borde.md) | Fallos de lectura, cambios de diseño, webhooks duplicados |
| [Planes y cuotas](docs/08-planes-y-cuotas.md) | Límites por plan y matriz de permisos |
| [Internacionalización](docs/09-internacionalizacion.md) | Diccionarios `es`/`en`, claves y formato de precios |
| [Plan de ejecución](docs/10-plan-de-ejecucion.md) | Hoja de ruta de 2 semanas y entregables diarios |
| [Pruebas y validación](docs/11-pruebas-y-validacion.md) | Matriz QA, tiendas reales, formatos de moneda |
| [Despliegue y operación](docs/12-despliegue-y-operacion.md) | Entornos, secretos, cron, monitoreo y costos |
| [Identidad y go-to-market](docs/13-identidad-y-go-to-market.md) | Nombres, posicionamiento, contenido y meta de validación |
| [Trazabilidad](docs/trazabilidad.md) | Requisito → componente → prueba |
| [Estado](docs/estado.md) | Foto actual y siguiente paso |
| [Tablero](docs/tablero.md) | Única fuente del estado de las tareas |
| [Decisiones](docs/decisiones.md) | Registro `DEC-XXX` |
| [Ideas y propuestas](docs/ideas-y-propuestas.md) | Registro `IDEA-XXX` |
| [ADRs](docs/adr/) | Decisiones de arquitectura registradas |

## Siguientes pasos

Las tareas, su orden y su estado están en el [tablero](docs/tablero.md); la foto actual del proyecto, en [estado](docs/estado.md).
