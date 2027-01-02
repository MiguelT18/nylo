# 02 — Especificación de requisitos

## Requisitos funcionales (RF)

### RF-01 — Autenticación sin fricción

**Descripción:** permitir el inicio de sesión exclusivamente con **Google OAuth** o **Magic Link** a través de Supabase Auth.

**Criterios de aceptación**

1. La extensión y el panel web ofrecen únicamente los botones «Continuar con Google» y «Enviar enlace mágico».
2. No existe registro con contraseña ni flujo de recuperación de contraseña.
3. Tras autenticarse, se crea o actualiza la fila correspondiente en `public.users` vinculada a `auth.users.id`.
4. La sesión se conserva entre aperturas del popup y se refresca automáticamente; si caduca, se solicita de nuevo el acceso sin perder datos del formulario.
5. El Magic Link muestra confirmación de envío y permite reenviar tras un intervalo de espera.
6. El idioma preferido del usuario (`users.language`) se sincroniza con la interfaz cuando el usuario cambia de idioma.

**Notas de implementación:** en la extensión, el callback de Magic Link debe redirigir al origen de la extensión (`chrome.runtime.getURL`) o a una página de callback del panel; nunca a un dominio de terceros. Aplicar PKCE.

### RF-02 — Detección nativa Shopify

**Descripción:** al agregar una URL de Shopify, consultar `/products/[handle].json` para extraer título, precio exacto, variantes y disponibilidad de inventario.

**Criterios de aceptación**

1. Dada una URL de producto Shopify normalizada, el sistema construye la URL del JSON añadiendo `.json` al path del producto (por ejemplo `https://tienda.com/products/camisa-azul` → `https://tienda.com/products/camisa-azul.json`).
2. Si la respuesta HTTP es `200` y el cuerpo contiene una estructura de producto Shopify válida (`product` con `title`, `variants`), se guarda `is_shopify = true`.
3. Se extraen y persisten: título, precio actual de la variante principal y disponibilidad de inventario de la variante principal.
4. `last_value` refleja el valor canónico usado para comparar y `history` recibe el valor inicial al crear el monitor.
5. Si la respuesta no es `200`, no es JSON válido o no tiene forma de producto, se marca `is_shopify = false` y se continúa con el flujo del selector visual (RF-03), sin error visible bloqueante.
6. La detección no depende de selectores visuales del DOM.

**Notas de implementación:** normalizar la URL quitando query/fragmentos y variantes de idioma conocidas cuando sea necesario; conservar el `handle`. En la fase de validación se prueban 10 tiendas Shopify reales.

### RF-03 — Selector visual de respaldo

**Descripción:** para tiendas no Shopify, activar un selector DOM que resalte elementos bajo el cursor y almacene un selector CSS único.

**Criterios de aceptación**

1. Al añadir una URL no Shopify, se activa el modo selección en la pestaña activa.
2. Al mover el cursor, el elemento bajo él se resalta visualmente (overlay) sin alterar la página.
3. Al hacer clic, se captura un selector CSS único y estable para el elemento y su valor visible (texto o estado de stock).
4. El usuario ve el valor inicial detectado antes de confirmar; puede cancelar con `Esc` sin crear el monitor.
5. Si salir de la página o cancelar, no se guarda ningún monitor ni historial.
6. El selector almacenado se persiste en `monitors.css_selector`; si la URL sí era Shopify, se prefiere la lectura nativa.

**Notas de implementación:** el selector debe evitar clases generadas dinámicamente; priorizar `id`, atributos `data-*` estables, `name` y combinaciones `nth-of-type`. El resaltado vive en el content script aislado.

### RF-04 — Gestión de monitores

**Descripción:** listar, pausar, reanudar, eliminar, editar frecuencia y forzar una revisión manual desde la extensión o el panel web.

**Criterios de aceptación**

1. El usuario ve la lista de sus monitores con título, URL, último valor, estado (`ACTIVE`/`PAUSED`/`ERROR`) y `last_checked_at`.
2. `Pausar` cambia el estado a `PAUSED`; `Reanudar` lo devuelve a `ACTIVE`.
3. `Eliminar` solicita confirmación y borra el monitor y su historial (según política de borrado en cascada).
4. La frecuencia editable solo admite valores permitidos por el plan (`24`, `6`, `1` horas) y no puede ser menor que el mínimo del plan. El panel permite cambiarla en un producto o en todos a la vez (`DEC-056`).
5. «Revisar ahora» encola/ejecuta una revisión inmediata y actualiza `last_checked_at`; si falla, muestra el error y el estado `ERROR`.
6. Las acciones están disponibles tanto en el popup de la extensión como en el panel web.
7. Todas las acciones verifican que el monitor pertenece al usuario autenticado (RLS + comprobación en API).

### RF-05 — Evaluación y alertas

**Descripción:** registrar cambios en el histórico y enviar alertas vía Telegram o Email según la regla elegida (`ANY`, `PRICE_DROP`, `STOCK`).

**Criterios de aceptación**

1. Cada revisión exitosa compara el valor nuevo con `monitors.last_value` usando la regla correspondiente.
2. Si hay cambio, se inserta una fila en `history` con `monitor_id`, `value` y `recorded_at = NOW()`.
3. El envío de alerta se decide con el pseudocódigo `EvaluarYNotificar` (ver [Lógica de precios y alertas](06-logica-precios-y-alertas.md)).
4. Si el usuario tiene `telegram_chat_id` y su plan incluye Telegram, se envía un mensaje de Telegram; el email se envía como respaldo según el pseudocódigo.
5. El mensaje incluye título del monitor, valor anterior, valor nuevo y URL.
6. Si una revisión falla en extracción, se registra el estado `ERROR` y no se inserta historial falso.
7. Los cambios de precio se comparan con precios normalizados (formato internacional).

### RF-06 — Control de cuotas por plan

**Descripción:** restringir la cantidad máxima de monitores y la frecuencia mínima según el nivel de suscripción activo.

**Criterios de aceptación**

1. Antes de crear un monitor se cuentan los monitores activos del usuario y se compara con el límite de su plan (`FREE` 3, `PRO` 30, `AGENCY` 150).
2. Si se alcanza el límite, la operación se rechaza con el mensaje «Has alcanzado el límite de tu plan. Actualiza a Pro.» (localizado).
3. La frecuencia mínima se valida por plan: `FREE` 24 h, `PRO` 6 h, `AGENCY` 1 h.
4. Los límites se aplican en servidor (Edge Function/RLS/triggers) además de en la UI; manipular la extensión no permite saltarlos.
5. El cambio de `plan_tier` por webhook del MoR se refleja en la siguiente comprobación de cuotas.
6. Un plan desconocido o ausente se trata como `FREE`.

## Requisitos no funcionales (RNF)

| Código | Nombre | Especificación | Criterios de aceptación |
|---|---|---|---|
| **RNF-01** | Compatibilidad | Extensión basada en Manifest V3, operativa en Chrome, Brave y Opera | El mismo paquete MV3 se instala y ejecuta en las tres versiones soportadas; no usa APIs no disponibles en MV3 ni scripts remotos |
| **RNF-02** | Transparencia operativa | Todo monitor indica estado (`ACTIVE`, `PAUSED`, `ERROR`) y fecha/hora de última verificación exitosa | La lista muestra estado y `last_checked_at` en hora local; si nunca se ha verificado, indica «Pendiente»; `ERROR` se distingue visualmente |
| **RNF-03** | Internacionalización | Interfaz en español (`es`) e inglés (`en`) mediante diccionarios JSON | No hay textos visibles hardcodeados; existe selector de idioma; se persiste `users.language`; los formatos de fecha/número respetan el locale |
| **RNF-04** | Costo marginal mínimo | Arquitectura serverless diseñada para operar cerca de costo fijo cero durante la validación | El motor de revisión corre en capa gratuita/edge; no hay servidores dedicados ni bases de datos siempre encendidas de pago; el costo escala con uso |

## Matriz de prioridad (MoSCoW)

| Prioridad | Requisitos |
|---|---|
| **Must** | RF-01, RF-02, RF-03, RF-04, RF-05, RF-06, RNF-01, RNF-02, RNF-03, RNF-04 |
| **Should** | Exportación CSV, gráficas simples del panel, «Revisar ahora» con indicador «Última revisión: hace X min» |
| **Could** | Múltiples destinatarios de alerta, gestión de asientos de agencia, plantillas de email personalizables |
| **Won't (MVP)** | App móvil, marketplaces adicionales con API nativa, passwords, idioma distinto de `es`/`en` |

## Supuestos y dependencias

- Supabase Auth soporta Google OAuth y Magic Link en el proyecto configurado (requiere credenciales OAuth de Google y URL de redirección permitida).
- Las tiendas Shopify objetivo exponen `/products/[handle].json` públicamente; el caso contrario está cubierto por el fallback (RF-03, caso borde 1).
- El proveedor MoR envía webhooks firmados con un secreto compartido y permite reintentos (de ahí la idempotencia).
- El plan `AGENCY` requiere una definición funcional de «3 usuarios» antes de su lanzamiento comercial (hueco detectado).
- Telegram requiere que el usuario vincule su chat mediante el bot; el mecanismo de vinculación se especifica en [Procesos de negocio](05-procesos-de-negocio.md#vinculación-de-telegram).

## Requisitos de datos derivados

- Toda tabla de usuario debe estar protegida por Row Level Security.
- Las operaciones del motor de revisión usan la clave de servicio y no exponen datos entre usuarios.
- Los webhooks del MoR deben registrar `event_id` antes de modificar el plan (caso borde 3).
- Ver DDL en [Modelo de datos](04-modelo-de-datos.md) y SQL en [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql).

## Trazabilidad

La correspondencia requisito → componente → prueba está en [trazabilidad.md](trazabilidad.md).
