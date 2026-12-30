# 10 — Plan de ejecución de 2 semanas

El PDF fija un **MVP en 2 semanas**, con desarrollo y contenido en paralelo. La hoja de ruta se organiza en dos semanas y se mapea a los directorios del repositorio.

## Semana 1 — Producto base y construcción en público

| Días | Objetivo | Entregables | Directorios / artefactos | Criterio de hecho |
|---|---|---|---|---|
| **Días 1–2** | Base y Auth | Extensión React + TypeScript + Vite (MV3) inicializada; proyecto Supabase; Supabase Auth con Google OAuth y Magic Link; tablas `users`, `monitors`, `history`; migración aplicada; **clip de 15 s** anunciando el inicio del proyecto | `extension/`, `supabase/migrations/0001_init.sql`, `packages/shared/` | Login funciona en Chrome; RLS activa; app vacía carga en Brave/Opera; clip publicado |
| **Días 3–4** | Selector visual + Shopify JSON | Content Script de selección visual con resaltado y selector CSS único; detector automático de `/products/[handle].json`; parseo de título/precio/variante/disponibilidad; fallback a selector; pantalla de alta de monitor | `extension/src/content/`, `extension/src/popup/`, `packages/shared/src/shopify/` | Alta de monitor en una tienda Shopify real y en una no Shopify; valor inicial en `history` |
| **Días 5–7** | Cron + alertas | Worker/Edge Function horaria (`check-monitors`); integración Telegram Bot y Resend; normalización de precios y reglas `ANY`/`PRICE_DROP`/`STOCK`; indicador «Última revisión: hace X min» con botón «Revisar ahora»; **demo de 20 s** recibiendo una alerta real en Telegram | `supabase/functions/check-monitors/`, `supabase/functions/_shared/`, `packages/shared/src/pricing/`, `packages/shared/src/alerts/` | Un cambio de precio real dispara alerta Telegram y email; estado y `last_checked_at` visibles |

## Semana 2 — Cobros, pulido y lanzamiento

| Días | Objetivo | Entregables | Directorios / artefactos | Criterio de hecho |
|---|---|---|---|---|
| **Días 8–9** | Dashboard, i18n y MoR | Panel minimalista en Vercel con historial y exportación CSV; integración de suscripciones mediante Merchant of Record (checkout + webhook idempotente); diccionario Español/Inglés completo en extensión y panel | `dashboard/`, `supabase/functions/mor-webhook/`, `extension/src/i18n/`, `dashboard/src/i18n/` | Panel desplegado; cambio de plan reflejado por webhook; UI usable en `es` y `en` |
| **Días 10–11** | Pruebas y Chrome Web Store | Validar en **10 tiendas Shopify reales** y **5 no Shopify** (símbolos `$`, `€`, comas y puntos); corregir bugs; capturas de pantalla; política de privacidad; ficha y envío a revisión de Chrome Web Store | `extension/public/`, `docs/`, `supabase/tests/` | 15/15 tiendas leídas o con fallback controlado; paquete enviado a revisión; privacidad publicada |
| **Días 12–14** | Contenido y primeros clientes | Publicar videos cortos diarios en TikTok/Reels/Shorts alternando tres ángulos: **El Dolor**, **La Comparativa**, **El Caso de Uso**; preparar canal de soporte y onboarding | `docs/13-identidad-y-go-to-market.md`, calendario de contenido | Publicación diaria; primer flujo de instalación y primer cliente potencial contactado |

## Dependencias y ruta crítica

```mermaid
flowchart LR
    A["Días 1-2<br/>Base + Auth + Esquema"] --> B["Días 3-4<br/>Selector + Shopify JSON"]
    B --> C["Días 5-7<br/>Cron + Alertas"]
    A --> D["Días 8-9<br/>Dashboard + i18n + MoR"]
    C --> D
    C --> E["Días 10-11<br/>Pruebas + CWS"]
    D --> E
    E --> F["Días 12-14<br/>Contenido + primeros clientes"]
```

- **Ruta crítica:** Auth/esquema → extracción → motor de revisión → pruebas/tienda.
- **Paralelizable:** contenido (guiones, clips) se graba desde el Día 1; i18n puede avanzar con las claves del catálogo.
- **Riesgo principal:** selectores/DOM roto en tiendas no Shopify; colchón en Días 10–11 para corregir con tiendas reales.
- **Dependencia externa:** credenciales de Google OAuth, cuenta MoR, bot de Telegram y dominio verificado en Resend deben solicitarse en Días 1–2.

## Definición de “terminado” (DoD) por entregable

- Código en el directorio acordado, con tipos estrictos de TypeScript y sin secretos.
- Pruebas unitarias de la lógica de dominio en `packages/shared/tests` y pruebas de integración de flujos críticos.
- Textos en `es.json` y `en.json` sincronizados.
- Documentación actualizada en `docs/` si cambia una regla o el modelo de datos.

## Hitos verificables

| Hito | Fecha objetivo | Evidencia |
|---|---|---|
| M0 — Repositorio documentado y esqueleto | Antes del Día 1 | Este repositorio (`docs/`, árbol, SQL base) |
| M1 — Login + esquema operativo | Día 2 | Usuario puede autenticarse; tablas creadas |
| M2 — Alta de monitor en 2 tiendas | Día 4 | Registros en `monitors` + `history` |
| M3 — Alerta real recibida | Día 7 | Demo de 20 s; log del cron y mensajes enviados |
| M4 — Panel + cobros + i18n | Día 9 | Panel en Vercel; webhook procesado; UI en dos idiomas |
| M5 — Envío a Chrome Web Store | Día 11 | Paquete en revisión; matriz de 15 tiendas |
| M6 — Lanzamiento y contenido | Día 14 | Videos publicados; landing/onboarding listos |
| M7 — Validación | Semanas 1–4 post-lanzamiento | **3 clientes pagos a $19 USD/mes** |

## Después del lanzamiento (4 semanas de validación)

- **Meta:** conseguir los primeros **3 clientes pagos ($19 USD/mes)** durante las primeras **4 semanas** posteriores al lanzamiento.
- **Interpretación:** confirma disposición real de pago en el segmento B2B antes de invertir en funcionalidades avanzadas.
- **Revisión semanal:** métricas de activación, alertas entregadas, fallos de extracción y conversión `FREE → PRO`.
- **Criterio de inversión:** si se cumple la meta, priorizar `AGENCY` multi-usuario, destinatarios múltiples y retención/estadísticas avanzadas. Si no, revisar posicionamiento, precio y tiendas objetivo antes de ampliar producto.

## Backlog posterior al MVP (no bloquea el lanzamiento)

1. `workspace_members` y asientos para `AGENCY`.
2. `alert_deliveries` con reintentos y auditoría.
3. Múltiples variantes de Shopify por monitor.
4. Portal de cliente del MoR enlazado desde el panel.
5. Retención diferenciada de historial y más gráficas.
6. Automatización de reintentos/backoff para tiendas con rate limit.
