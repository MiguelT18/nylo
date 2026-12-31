# 13 — Identidad sugerida y go-to-market

## Nombre y marca

- **Nombre de trabajo del repositorio:** `Nylo`.
- **Opciones propuestas en el documento fuente** (nombres cortos, fáciles de recordar en inglés y español, estilo marca tecnológica): **Zeko, Lumo, Kiro, Vexi, Zapi, Rivo, PinPrice, RivalPing**.
- Antes de lanzar: comprobar disponibilidad de dominio, usuario de redes y posible conflicto de marca en el país objetivo. El nombre definitivo debe reflejar «monitor de precios/stock para vendedores», no una herramienta de cupones para consumidor.

## Logo

- **Archivos:** SVG en `extension/src/assets/logos/` y `dashboard/src/assets/logos/` (las dos carpetas son iguales); iconos de la extensión en `extension/public/icons/`; favicon, iconos de app e imagen para compartir en `dashboard/public/`.
- **Variantes:** `auto` sigue el tema del sistema; `claro` y `oscuro` son para un fondo de ese tono; `blanco` y `negro`, a una tinta.
- **Colores:** coral `#FF8A5C`, crema `#FFF8F0` y tinta `#1B1620`.
- **Pendiente:** `og:image` del panel, que necesita el dominio definitivo.

## Público objetivo

- **Vendedores Shopify** que invierten en publicidad y necesitan reaccionar a cambios de la competencia.
- **E-commerce** en general (tiendas propias, WooCommerce, etc.) con competidores online.
- **Agencias** que gestionan varias tiendas y necesitan vigilar precios/stock de clientes o rivales.

**Mercado inicial:** hispanohablantes y mercado global en inglés. La interfaz nativa en español es una ventaja frente a herramientas líderes con soporte pobre en español.

## Posicionamiento

> «Selecciona el precio o el stock de tu competidor en un clic y recibe una alerta fiable en Telegram o email cuando cambie.»

Diferenciadores frente a herramientas B2C como Keepa:

1. **Confiabilidad visible:** última revisión exitosa, estado del monitor y botón «Revisar ahora».
2. **Autenticación sin fricción:** Google OAuth y Magic Link (sin contraseñas).
3. **Español e inglés nativos.**
4. **Compatibilidad Chromium:** Chrome, Brave y Opera.
5. **Shopify primero:** lectura del JSON público antes de depender del DOM.
6. **Precio orientado a negocio:** plan gratuito para probar, Pro a $19 USD/mes y Agencia a $49 USD/mes.

## Mensaje por segmento

| Segmento | Dolor | Mensaje |
|---|---|---|
| Vendedor Shopify | «Bajaron el precio y me enteré tarde» | «Entérate del cambio de precio o stock de tu competidor en el momento en que ocurre» |
| Agencia | «Gestiono muchas tiendas y revisar competidores a mano no escala» | «Monitoriza hasta 150 productos competidores con alertas en Telegram y email» |
| E-commerce no Shopify | «Las extensiones solo funcionan en Amazon o Shopify» | «Funciona en cualquier tienda: selecciona el precio con un clic» |

## Estrategia de contenido (Días 12–14 y continuo)

Publicar **videos cortos diarios** en TikTok, Reels y Shorts alternando tres ángulos:

1. **El Dolor:** «bajada de precio sin enterarse» — mostrar una tienda que baja el precio y cómo el vendedor se entera tarde; presentar la alerta de Nylo.
2. **La Comparativa:** «confiabilidad y español frente a extensiones rotas» — contrastar con las quejas típicas (gráficas que no cargan, extensiones detenidas, sin español).
3. **El Caso de Uso:** «escalar Meta Ads cuando un competidor se queda sin stock» — mostrar una alerta de stock y la decisión publicitaria que permite tomar.

**Formatos sugeridos:**

- Duración 15–30 s; gancho en los primeros 2 s.
- Grabación de pantalla real con la extensión y la alerta llegando al móvil (Telegram).
- Cierre con llamada a la acción: instalar gratis (hasta 3 monitores) y enlace en bio.
- Subtítulos en español e inglés; reutilizar el mismo guion en ambos idiomas.

**Calendario mínimo (Días 12–14):**

| Día | Ángulo | Entregable |
|---|---|---|
| 12 | El Dolor | 1 video corto + clip de inicio si no se publicó antes |
| 13 | La Comparativa | 1 video corto con comparación de fiabilidad/idioma |
| 14 | El Caso de Uso | 1 video corto de stock + demo de 20 s reutilizable |

## Lanzamiento

Checklist de lanzamiento (Días 10–14):

- [ ] Ficha de Chrome Web Store con capturas, video/demo, descripción `es`/`en` y política de privacidad.
- [ ] Landing simple (puede ser el panel público o una página estática) con propuesta de valor, planes y botón «Añadir a Chrome». Hasta entonces, la pública es la [lista de espera](14-landing-lista-de-espera.md).
- [ ] Enlace de instalación y onboarding (crear cuenta → añadir primer monitor → vincular Telegram).
- [ ] Soporte mínimo: email o formulario; documentación de ayuda básica.
- [ ] Canales sociales creados y bio con enlace.
- [ ] Demos grabadas (clip de 15 s de inicio, demo de 20 s de alerta real).

## Meta de validación

> **Conseguir los primeros 3 clientes pagos ($19 USD/mes) durante las primeras 4 semanas posteriores al lanzamiento.**

**Por qué importa:** confirma disposición real de pago en el segmento B2B antes de invertir tiempo y dinero en funcionalidades avanzadas (multi-usuario, más integraciones, analítica).

**Plan de seguimiento:**

| Semana | Foco | Métrica |
|---|---|---|
| 1 | Lanzamiento y primeras instalaciones | Instalaciones, registros, primer monitor creado |
| 2 | Activación | % usuarios con alerta recibida; tasa de `ERROR` |
| 3 | Conversión | Pruebas de `FREE`, contacto con usuarios, conversión a `PRO` |
| 4 | Cierre | Clientes pagos activos; feedback cualitativo |

**Criterios para decidir siguientes inversiones:**

- Si se alcanzan 3 clientes pagos: priorizar `AGENCY` multi-usuario, destinatarios múltiples, variantes Shopify y automatización de reintentos.
- Si no se alcanza: revisar precio, segmento (agencias vs. vendedores) y mensaje; no añadir features antes de entender la falta de disposición de pago.

## Riesgos de go-to-market

| Riesgo | Mitigación |
|---|---|
| Dependencia de una sola plataforma (Chrome Web Store) | Publicar también en Brave/Opera y llevar tráfico a la landing propia |
| Competidores establecidos (Keepa, etc.) | Enfocarse en el nicho B2B, español y fiabilidad operativa; no competir por cazadores de ofertas |
| Bajo volumen inicial de usuarios | Validación con 3 clientes pagos; contenido orgánico diario; contacto directo con agencias |
| Churn temprano | Onboarding claro, alerta real en la primera sesión, soporte cercano |
| Cambios de política de Shopify/tiendas | Fallback por selector y comunicación transparente del estado `ERROR` |
