# 01 — Visión general y estrategia del producto

## Resumen ejecutivo

**Nylo** es una extensión de navegador (Manifest V3) y micro-SaaS B2B de suscripción recurrente que monitoriza el precio y el stock de productos de la competencia. El vendedor selecciona un precio o stock en una página de competidor con **1 clic** y recibe una **alerta fiable** por Telegram o correo electrónico cuando cambia.

El objetivo de negocio es generar ingresos recurrentes globales (efecto de interés compuesto) evitando la fricción administrativa local y el desgaste de herramientas genéricas orientadas al consumidor final.

## Problema y posicionamiento

- **Alternativa B2C (Keepa y similares):** compradores finales buscando ofertas gratis. Las reseñas negativas destacan gráficas que no cargan, extensiones detenidas y falta de fiabilidad.
- **Propuesta B2B:** herramienta operativa para tiendas online y agencias que **invierten en publicidad** y necesitan reaccionar rápido ante cambios de precio o stock de la competencia.
- **Principio de diseño del MVP:** hacer una sola tarea de forma impecable — seleccionar precio/stock de un competidor en 1 clic y alertar de forma confiable.

## Ventajas competitivas derivadas de reseñas negativas

| Dolor del mercado | Respuesta de Nylo | Requisito relacionado |
|---|---|---|
| Gráficas que no cargan / extensiones detenidas | Marca temporal exacta de la última revisión exitosa y botón «Revisar ahora» | RNF-02, RF-04 |
| Contraseñas manuales y correos de recuperación rotos | Solo Google OAuth y Magic Link vía Supabase Auth | RF-01 |
| Mercado hispano desatendido por líderes técnicos | Interfaz nativa en español e inglés | RNF-03 |
| Compatibilidad irregular entre Chromium | Pruebas explícitas en Chrome, Brave y Opera | RNF-01 |
| Fragilidad de selectores visuales en Shopify | Lectura directa del JSON público `/products/[handle].json` antes de depender del DOM | RF-02, RF-03 |

## Actores del sistema

| Actor | Descripción | Responsabilidades |
|---|---|---|
| **Usuario (vendedor / agencia)** | Instala la extensión | Autenticarse, añadir productos competidores, configurar reglas y canales de alerta, consultar historial |
| **Motor de revisión (cron / worker)** | Proceso autónomo programado | Consultar monitores pendientes, normalizar valores extraídos, detectar cambios y disparar notificaciones |
| **Proveedor de pagos (Merchant of Record)** | Gestiona cobros globales, impuestos y facturación | Enviar eventos por webhook para actualizar el nivel de suscripción |

Actores implícitos derivados de la arquitectura: **Supabase** (Auth, PostgreSQL, Edge Functions), **Telegram Bot API**, **Resend** (email), **Vercel** (panel web) y las **tiendas objetivo** (Shopify u otras).

## Propuesta de valor

1. **Fiabilidad visible:** el usuario siempre ve el estado (`ACTIVE`/`PAUSED`/`ERROR`), cuándo se revisó por última vez y puede forzar una revisión.
2. **Cero fricción de acceso:** sin contraseñas; Google OAuth o Magic Link.
3. **Localización real:** español e inglés desde el primer día.
4. **Velocidad de configuración:** un clic para seleccionar el elemento; detección automática en Shopify.
5. **Alertas donde el usuario vive:** Telegram instantáneo para planes de pago, email como respaldo universal.

## Métricas y meta de validación

- **Meta inicial:** 3 clientes pagos a **$19 USD/mes** durante las **4 semanas posteriores** al lanzamiento.
- **Interpretación:** confirma disposición real de pago en el segmento B2B antes de invertir en funcionalidades avanzadas.
- **Métricas de soporte sugeridas (decisión derivada):** activación (primer monitor creado), primera alerta entregada, tasa de fallos de extracción por tienda, conversión `FREE → PRO`.
- **Criterio de continuación:** si no se alcanza la meta, revisar posicionamiento, tiendas objetivo y precio antes de ampliar alcance.

## Alcance y no objetivos del MVP

**Dentro del alcance**

- Autenticación con Google OAuth y Magic Link (RF-01).
- Detección nativa Shopify y selector visual de respaldo (RF-02, RF-03).
- Gestión de monitores y revisión manual (RF-04).
- Evaluación de cambios, historial y alertas Telegram/Email (RF-05).
- Cuotas por plan `FREE`/`PRO`/`AGENCY` (RF-06).
- Panel web con historial, gráficas simples y exportación CSV.
- Suscripciones mediante Merchant of Record.
- i18n `es`/`en` y compatibilidad Chrome, Brave y Opera.

**Fuera del alcance del MVP**

- Gestión de contraseñas propias.
- Cazas de ofertas para consumidor final (B2C).
- Integraciones nativas con marketplaces distintos de Shopify más allá del selector visual.
- Aplicaciones móviles nativas.
- Facturación propia o cálculo de impuestos propio (lo resuelve el MoR).
- Lenguajes experimentales o de nicho: el PDF descarta explícitamente su uso en el MVP para evitar fricción de empaquetado, falta de SDK y depuración de bajo nivel.

## Restricciones y riesgos de alto nivel

| Riesgo | Impacto | Mitigación en el MVP |
|---|---|---|
| Selectores CSS frágiles en tiendas no Shopify | Pérdida de lecturas | Detección automática, fallback, estado `ERROR` y botón «Volver a seleccionar elemento» |
| Bloqueo de acceso a `/products/[handle].json` | Sin lectura nativa | Fallback a HTML + selector CSS; si falla, estado `ERROR` y aviso |
| Costos de infraestructura | Margen negativo en validación | Arquitectura serverless y cuotas por plan para acotar el cron |
| Reintentos duplicados del MoR | Plan incorrecto o doble efecto | Idempotencia por `event_id` antes de modificar `plan_tier` |
| Límites de rate en tiendas o Telegram | Alertas perdidas | Reintentos controlados, timeout por fetch y alertas desacopladas del guardado |
| Complejidad de multi-usuario en `AGENCY` | Bloqueo comercial del plan | Hueco detectado; diseñar `workspace_members` antes de vender `AGENCY` |

## Documentos relacionados

- [Requisitos](02-requisitos.md)
- [Arquitectura](03-arquitectura.md)
- [Planes y cuotas](08-planes-y-cuotas.md)
- [Plan de ejecución](10-plan-de-ejecucion.md)
- [Identidad y go-to-market](13-identidad-y-go-to-market.md)
