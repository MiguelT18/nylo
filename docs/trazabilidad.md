# Matriz de trazabilidad

Relaciona cada requisito del documento fuente con su documentación, módulo del árbol de directorios y pruebas previstas.

## Requisitos funcionales

| Requisito | Documentación | Componentes / directorios | Pruebas |
|---|---|---|---|
| **RF-01** Autenticación Google OAuth / Magic Link | [02-requisitos](02-requisitos.md#rf-01--autenticación-sin-fricción), [03-arquitectura](03-arquitectura.md), [12-despliegue](12-despliegue-y-operacion.md) | `extension/src/popup`, `extension/src/auth`, `extension/src/lib`, `dashboard/src/pages`, Supabase Auth, `supabase/migrations/0001_init.sql` (`handle_new_user`) | T-AUTH-01, T-AUTH-02; prueba manual Google/Magic Link en panel y extensión |
| **RF-02** Detección nativa Shopify | [02-requisitos](02-requisitos.md#rf-02--detección-nativa-shopify), [05-procesos](05-procesos-de-negocio.md#p1--creación-y-validación-de-un-nuevo-monitor), [06-logica](06-logica-precios-y-alertas.md) | `packages/shared/src/shopify`, `extension/src/lib`, `supabase/functions/_shared/shopify`, `supabase/functions/check-monitors` | T-P1-01, T-EDGE-01, T-EDGE-02; 10 tiendas Shopify reales |
| **RF-03** Selector visual de respaldo | [02-requisitos](02-requisitos.md#rf-03--selector-visual-de-respaldo), [05-procesos](05-procesos-de-negocio.md), [07-casos-borde](07-casos-borde.md) | `extension/src/content`, `extension/src/background`, `extension/src/popup`, `packages/shared/src/readings`, `supabase/migrations/0009_visual_selector.sql` | `extension/tests/selector.test.ts`, T-P1-02, T-P1-03, T-EDGE-03; 5 tiendas no Shopify reales |
| **RF-04** Gestión de monitores y revisión manual | [02-requisitos](02-requisitos.md#rf-04--gestión-de-monitores), [05-procesos](05-procesos-de-negocio.md#revisión-manual-revisar-ahora) | `extension/src/popup`, `dashboard/src/pages`, `extension/src/background`, `supabase/functions/check-monitors` | T-P2-*, T-EDGE-06 a T-EDGE-10 (`supabase/tests/engine.test.ts`); prueba manual de pausar/reanudar/eliminar/editar |
| **RF-05** Evaluación, historial y alertas | [02-requisitos](02-requisitos.md#rf-05--evaluación-y-alertas), [05-procesos](05-procesos-de-negocio.md#p3--evaluación-y-envío-de-alertas), [06-logica](06-logica-precios-y-alertas.md) | `packages/shared/src/alerts`, `packages/shared/src/pricing`, `supabase/functions/check-monitors`, `supabase/functions/_shared/alerts` | T-ALERT-01..12, T-PRICE-01..20, T-P2-02, T-P3-01..04 |
| **RF-06** Control de cuotas por plan | [02-requisitos](02-requisitos.md#rf-06--control-de-cuotas-por-plan), [08-planes](08-planes-y-cuotas.md) | `packages/shared/src/plans`, `supabase/migrations/` (triggers y RPC), `extension/src/popup`, `dashboard/src/pages` | Casos de cuota de [08-planes](08-planes-y-cuotas.md#pruebas-de-cuota); T-RLS-02 |

## Requisitos no funcionales

| Requisito | Documentación | Componentes / directorios | Pruebas |
|---|---|---|---|
| **RNF-01** Manifest V3 en Chrome, Brave y Opera | [02-requisitos](02-requisitos.md#requisitos-no-funcionales-rnf), [03-arquitectura](03-arquitectura.md), [11-pruebas](11-pruebas-y-validacion.md#compatibilidad-de-navegadores-rnf-01) | `extension/public/manifest.json`, `extension/src/background`, `extension/src/content` | Prueba manual en Chrome, Brave y Opera |
| **RNF-02** Transparencia operativa (estado + última revisión) | [02-requisitos](02-requisitos.md#requisitos-no-funcionales-rnf), [04-modelo-datos](04-modelo-de-datos.md), [05-procesos](05-procesos-de-negocio.md) | `extension/src/popup`, `dashboard/src/pages`, columnas `status` y `last_checked_at` | T-P2-03, T-P2-04; prueba de UI de estados y «Revisar ahora» |
| **RNF-03** i18n `es`/`en` por diccionarios JSON | [02-requisitos](02-requisitos.md#requisitos-no-funcionales-rnf), [09-internacionalizacion](09-internacionalizacion.md) | `extension/src/i18n`, `dashboard/src/i18n`, `users.language`, `_shared/alerts` | Paridad de claves; pruebas de UI en ambos idiomas; alertas en ambos idiomas |
| **RNF-04** Costo marginal mínimo / serverless | [02-requisitos](02-requisitos.md#requisitos-no-funcionales-rnf), [03-arquitectura](03-arquitectura.md), [12-despliegue](12-despliegue-y-operacion.md#costos-rnf-04) | Supabase Edge Functions, Vercel, plan de cuotas, `supabase/functions/check-monitors` | Revisión de facturación en validación; prueba de carga del cron con lotes |

## Procesos y reglas

| Elemento | Documentación | Implementación prevista |
|---|---|---|
| P1 Alta y validación de monitor | [05-procesos](05-procesos-de-negocio.md#p1--creación-y-validación-de-un-nuevo-monitor) | `extension/src/popup`, `extension/src/content`, `packages/shared/src/shopify`, API de creación |
| P2 Evaluación periódica (cron) | [05-procesos](05-procesos-de-negocio.md#p2--evaluación-periódica-y-disparo-de-alertas-cron) | `supabase/functions/check-monitors` |
| P3 Evaluación y envío de alertas | [05-procesos](05-procesos-de-negocio.md#p3--evaluación-y-envío-de-alertas) | `packages/shared/src/alerts`, `supabase/functions/_shared/alerts` |
| Normalización de precios | [06-logica](06-logica-precios-y-alertas.md#normalización-de-precios-internacionales) | `packages/shared/src/pricing/normalize-price.ts` |
| Reglas `ANY` / `PRICE_DROP` / `STOCK` | [06-logica](06-logica-precios-y-alertas.md#reglas-de-alerta) | `packages/shared/src/alerts/evaluate-alert.ts` |
| Planes y cuotas | [08-planes](08-planes-y-cuotas.md) | `packages/shared/src/plans/limits.ts`, trigger SQL |
| Idempotencia MoR | [07-casos-borde](07-casos-borde.md#desarrollo-del-caso-3--webhooks-duplicados-del-mor), [05-procesos](05-procesos-de-negocio.md#webhook-del-merchant-of-record) | `supabase/functions/mor-webhook`, tabla `webhook_events` |
| Revisión manual | [05-procesos](05-procesos-de-negocio.md#revisión-manual-revisar-ahora) | Popup/panel + `check-monitors` (modo monitor único) |

## Casos borde

| Caso | Documentación | Mecanismo | Prueba |
|---|---|---|---|
| Fallo JSON Shopify | [07-casos-borde](07-casos-borde.md#desarrollo-del-caso-1--fallo-de-lectura-json-en-shopify) | `_shared/shopify` fallback + estado `ERROR` + aviso | T-EDGE-01, T-EDGE-02 |
| Selector CSS roto | [07-casos-borde](07-casos-borde.md#desarrollo-del-caso-2--selector-css-obsoleto) | `ERROR`, conservar `last_value`, botón reselección | T-EDGE-03 |
| Webhooks duplicados | [07-casos-borde](07-casos-borde.md#desarrollo-del-caso-3--webhooks-duplicados-del-mor) | `webhook_events.event_id` PK + transacción | T-EDGE-04, T-EDGE-05 |

## Estructura del repositorio → documentación

| Directorio | Responsabilidad | Documento principal |
|---|---|---|
| `extension/` | Extensión MV3 (popup, content script, background, i18n) | [03-arquitectura](03-arquitectura.md), [09-internacionalizacion](09-internacionalizacion.md) |
| `dashboard/` | Panel web Vercel | [03-arquitectura](03-arquitectura.md), [10-plan](10-plan-de-ejecucion.md) |
| `packages/shared/` | Dominio puro: precios, alertas, planes, Shopify, tipos | [06-logica](06-logica-precios-y-alertas.md), [08-planes](08-planes-y-cuotas.md) |
| `supabase/` | Esquema, RLS, Edge Functions, webhook | [04-modelo-datos](04-modelo-de-datos.md), [05-procesos](05-procesos-de-negocio.md), [12-despliegue](12-despliegue-y-operacion.md) |
| `docs/` | Documentación y ADRs | [README](README.md) |
| `scripts/` | Automatización y utilidades | [12-despliegue](12-despliegue-y-operacion.md) |
| `.github/workflows/` | CI | [11-pruebas](11-pruebas-y-validacion.md) |

## Decisiones de arquitectura

| ADR | Decisión | Documentos afectados |
|---|---|---|
| [0001](adr/0001-stack-tecnologico.md) | Stack TypeScript + React + Vite + Supabase | [03-arquitectura](03-arquitectura.md) |
| [0002](adr/0002-arquitectura-serverless-supabase.md) | Arquitectura serverless con Supabase Edge Functions | [03-arquitectura](03-arquitectura.md), [12-despliegue](12-despliegue-y-operacion.md) |
| [0003](adr/0003-lectura-nativa-shopify-y-selector-respaldo.md) | Shopify JSON primero, selector CSS como respaldo | [05-procesos](05-procesos-de-negocio.md), [07-casos-borde](07-casos-borde.md) |
| [0004](adr/0004-motor-de-revision-cron.md) | Motor de revisión por cron horario | [05-procesos](05-procesos-de-negocio.md), [12-despliegue](12-despliegue-y-operacion.md) |
| [0005](adr/0005-idempotencia-webhooks-mor.md) | Idempotencia de webhooks del MoR por `event_id` | [04-modelo-datos](04-modelo-de-datos.md), [07-casos-borde](07-casos-borde.md) |
