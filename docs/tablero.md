# Tablero Kanban

> Única fuente del estado de las tareas. Columnas: **Por hacer**, **En curso** (fecha y agente), **En revisión** (resumen, commits, comandos), **Bloqueado** (motivo y qué falta), **Hecho** (fecha y quién revisó). La revisión nunca la hace la misma sesión que implementó.

## Sprint activo

**Sprint 0 — Fundaciones documentales y esqueleto**
**Objetivo:** dejar la especificación completa, el árbol de directorios, la migración base de Supabase y los diccionarios i18n listos para iniciar la construcción.
**Fechas:** 2026-12-30 en adelante.

## Por hacer

| ID | Tarea | RF/RNF | Dependencias |
|---|---|---|---|
| T-015 | Vincular Telegram desde el panel con un código de un solo uso ([`05`](05-procesos-de-negocio.md#vinculación-de-telegram)). El envío ya está hecho en T-006; sin vincular, solo llega el correo | RF-05 | T-006 |
| T-007.5 | Panel: enlace a la facturación y despliegue en Vercel, con autorización de Miguel | RF-06 | T-007.3, T-008 |
| T-008 | Cobros MoR: checkout, webhook idempotente y cambio de `plan_tier` | RF-06 | T-002, T-007.3 |
| T-009 | Pruebas con 10 tiendas Shopify + 5 no Shopify, capturas, política de privacidad y envío a Chrome Web Store | RNF-01, RF-02, RF-03 | T-005, T-006, T-007.5 |
| T-010 | Contenido y lanzamiento: clip de 15 s, demo de 20 s, videos Días 12–14, página de instalación | Meta de validación | T-006, T-009 |

## En curso

Nada.

## En revisión

### T-006 y T-007.4 — Motor de revisión y «Revisar ahora»

- **Fecha de paso a revisión:** 2027-01-02
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-04, RF-05, RNF-02 y RNF-04.
- **Qué se hizo:** la función `check-monitors` reserva los monitores que tocan, lee su página, guarda la lectura y avisa por correo y, en los planes de pago, por Telegram. «Revisar ahora» del panel usa el mismo camino. Respeta el `robots.txt` de cada tienda. Migración `0010` (`DEC-063` a `DEC-066`).
- **Commits:** `feat(supabase): repartir y guardar las revisiones`, `feat(motor): revisar las tiendas y avisar de los cambios`, `feat(dashboard): revisar un producto al momento` y `feat(motor): respetar el robots.txt de cada tienda`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:db` y `pnpm dlx deno@2 check supabase/functions/check-monitors/index.ts`.
- **Resultados obtenidos (2027-01-02):** pasan todos. Con Deno, Supabase local, una tienda inventada y buzones de mentira: 12 productos en tres lotes, una bajada avisada por los dos canales, un 403 con reintento y una dirección interna rechazada. En el panel, con Edge: revisado, espera y fallo.
- **Fuera de esta tarea:** Shopify (T-005, bloqueada; T-EDGE-01 y T-EDGE-02 van con ella), vincular Telegram (T-015) y «Revisar ahora» en la extensión, que aún no tiene lista de productos.
- **Sin probar:** tiendas reales, el entorno de Supabase en la nube (despliegue, límite de CPU y consulta de DNS), y envíos reales con Resend y Telegram.
- **Revisor:** pendiente (otra sesión).

### T-012 — Continuar con Google

- **Fecha de paso a revisión:** 2027-01-02
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-01. Miguel la pidió el 2027-01-02 y se hizo en la extensión y en el panel.
- **Qué se hizo:** botón en las dos entradas, vuelta por la misma página que el enlace del correo (`DEC-061`), aviso propio si se cancela y el inglés se conserva en una cuenta nueva. En el panel, oculto hasta que Google esté activado (`DEC-062`); en la extensión, a la vista (`DEC-069`).
- **Commits:** `feat(auth): continuar con Google en la extensión y el panel`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm build`. En `pnpm dev`, el botón «dev» enseña «entrar» y «falla Google».
- **Resultados obtenidos (2027-01-02):** pasan todas. Con Auth local y una credencial inventada, la petición llega a la dirección de Google con la vuelta correcta; no se visitó Google. Visto a 320, 360, 390 y 1280 px, en claro y oscuro.
- **Falta de Miguel:** crear las credenciales y seguir los pasos de [`12`](12-despliegue-y-operacion.md#1-supabase). En producción, Google sigue desactivado.
- **Sin probar:** entrar con una cuenta de Google de verdad.
- **Revisor:** pendiente (otra sesión).

### T-016 — Rediseño de la extensión

- **Fecha de paso a revisión:** 2027-01-02
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-01, RF-03 y RNF-02. Pedida por Miguel el 2027-01-02.
- **Qué se hizo:** popup, página de vuelta del enlace y selector en la tienda con el estilo de la landing y el panel (`DEC-070`); un solo esqueleto con la sesión abierta; botón de Google siempre visible (`DEC-069`); cada producto vigilado enseña su valor, su estado y su última revisión.
- **Commits:** `refactor(shared): compartir la hora relativa`, `feat(extension): dar al selector el estilo del panel` y `feat(extension): rediseñar el popup y enseñar Google`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm build`. Todas las pantallas, en `pnpm dev:extension` y <http://localhost:5181/dev/popup.html>.
- **Resultados obtenidos (2027-01-02):** pasan todas. Visto a 320 y 360 px, en claro y oscuro, y el selector a 360 y 1000 px. Con la extensión compilada en Edge: primer pintado con y sin sesión, salida, sin red, Google apagado (con la base de producción) y encendido (simulado).
- **Sin probar:** entrar con una cuenta de Google, el popup desde el icono de la barra, Chrome, Brave y Opera, y lector de pantalla.
- **Revisor:** pendiente (otra sesión).

### T-005.1 — Selector visual

- **Fecha de paso a revisión:** 2027-01-02
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-03. Separada de T-005, que sigue bloqueada por Shopify; Miguel pidió construirla el 2027-01-02.
- **Qué se hizo:**
  - El popup mira la página abierta: «Elegir en la página», «Volver a elegir» si ya se vigila, cupo lleno, página que no es de una tienda y Shopify.
  - En la página, una capa recibe el ratón sin pulsar nada de la tienda. Lo señalado se enmarca y cuelga una etiqueta con lo que Nylo entiende, o por qué no lo entiende. También con teclado.
  - Una etiqueta enseña el valor antes de guardar, con nombre, regla y frecuencia. `Esc` cancela sin guardar.
  - El selector evita clases generadas y las que cambian con el dato, como `in-stock`.
  - Migración `0009`: RPC `reselect_monitor`, sin duplicados y con tope de tamaño.
- **Decisiones:** `DEC-058` a `DEC-060`.
- **Commits:** `feat(supabase): volver a elegir el dato de un monitor` y `feat(extension): elegir en la página el precio o el stock`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:db` y `pnpm dev:extension`, que sirve una tienda de ejemplo en <http://localhost:5181/dev/tienda.html>.
- **Resultados obtenidos (2027-01-02):** pasan todas. Con la extensión cargada en Edge sin ventana y Supabase local: alta, duplicado, volver a elegir, cupo lleno, Shopify y sesión perdida, en una página con CSP estricta. Visto a 320, 390 y 1280 px.
- **Sin probar:** tiendas reales, el clic en el icono de la barra (en la prueba se sustituyó `activeTab` por un permiso para `localhost`), Chrome, Brave, Opera y lector de pantalla.
- **Límites conocidos:** no llega a lo que está dentro de un `iframe` o de un componente cerrado de la tienda. El servidor lee sin ejecutar el JavaScript de la página: un dato que solo escribe JavaScript dará error.
- **Revisor:** pendiente (otra sesión).

### T-007 — Panel web

- **Fecha de paso a revisión:** 2027-01-02
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-01, RF-04, RF-05, RF-06, RNF-02, RNF-03. Solo lo que no depende de Shopify, de cobros ni de credenciales nuevas: Google sigue en T-012, «Revisar ahora» en T-007.4 y el despliegue en T-007.5.
- **Qué se hizo:**
  - **T-007.1, sesión:** enlace mágico, vuelta a la página pedida, enlace usado, sesión caducada, sin conexión, idioma guardado en la cuenta y cierre de sesión (`DEC-040`, `DEC-057`).
  - **T-007.2, lista:** Novedades y «Tus productos», con cuotas, estados, foto, edición, pausa, borrado y frecuencia de todos a la vez (`DEC-043` a `DEC-056`).
  - **T-007.3, detalle:** historial, gráfica y CSV; los 30 días de `FREE` los limita la base (`DEC-042`).
- **Migraciones:** `0007` y `0008`, probadas en local y en producción desde el 2027-01-02.
- **Commits:** los de ámbito `dashboard` desde `3e42385`, `refactor(auth): compartir el acceso entre la extensión y el panel`, `feat(supabase): guardar la foto de cada producto` y `fix(auth): reconocer siempre una sesión caducada`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `python scripts/verify-docs.py` y, con Supabase local, `pnpm test:db`. `pnpm dev` muestra el panel con ejemplos; el botón «dev» enseña cada estado, también los de la entrada.
- **Resultados obtenidos (2027-01-02):** pasan todas. Compilado contra Supabase local, con los correos en Mailpit: pedir el enlace, abrirlo en otra pestaña, volver a la página pedida, cambiar de idioma, salir en dos pestañas a la vez, enlace usado y sesión rechazada por el servidor. Visto a 320, 390 y 1280 px, en claro y oscuro.
- **Sin probar:** teléfono real, lector de pantalla, navegadores distintos de Edge y correos de verdad en Gmail u Outlook.
- **Revisor:** pendiente (otra sesión).

### T-014 — Prueba con 20 tiendas que no son Shopify

- **Fecha de paso a revisión:** 2027-01-01
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-03. Pedida por Miguel antes de construir el selector visual.
- **Qué se hizo:** dos productos por tienda, cinco rondas en unas 25 horas, a ritmo bajo y sin insistir ante un bloqueo.
- **Resultado:** precio en 18 de 20, stock en 15 y los dos en 14. Informe, límites y reparto de las 145 tiendas en [`11`](11-pruebas-y-validacion.md#prueba-con-20-tiendas-que-no-son-shopify-t-014).
- **Commits:** `docs(tablero): registrar el resultado de las 20 tiendas`.
- **Comprobar:** las lecturas y los scripts están en el equipo de Miguel, en `Downloads/nylo-t014`, fuera del repositorio; `node final.mjs` recalcula el resultado sin visitar ninguna tienda.
- **Revisor:** pendiente (otra sesión).

### T-013 — Lectura de stock en varios idiomas y precio «379€95»

- **Fecha de paso a revisión:** 2026-12-31
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-03, RF-05.
- **Qué se hizo:** `toStockState` entiende ocho idiomas y cantidades, y responde `UNKNOWN` si no comprende el texto entero. `normalizePrice` lee `379€95`. `evaluateAlert` ya no avisa ni guarda una lectura dudosa (`DEC-039`). Texto `errors.UNKNOWN_STOCK` en los dos idiomas.
- **Commits:** `fix(precios): leer precios con el símbolo como coma` y `fix(alertas): no adivinar el stock dudoso`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm build`.
- **Resultados obtenidos (2026-12-31):** pasan todas. Con los textos de la primera ronda de T-014, el stock visible se entiende en 15 de 20 tiendas (antes 7) y el precio en 18 (antes 17), sin contradecir los datos internos de ninguna.
- **Sin probar:** italiano, portugués y neerlandés con tiendas reales. `ANY` sigue comparando el texto literal.
- **Revisor:** pendiente (otra sesión).

### T-004 — Extensión base e inicio de sesión con enlace mágico

- **Fecha de paso a revisión:** 2026-12-31
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-01 (sin Google, que pasa a T-012), RNF-01, RNF-03.
- **Qué se hizo:**
  - Popup con acceso por correo, espera de un minuto para reenviar y aviso si el enlace ya no sirve. Recuerda el envío aunque se cierre.
  - `auth.html` recibe el enlace, y la sesión se guarda en `chrome.storage.local` y se refresca sola (`DEC-036`). Distingue sesión caducada de falta de conexión.
  - Pantalla inicial con el plan, los productos en uso y cerrar sesión; los datos llegan por la API con RLS. Añadir productos es T-005.
  - Español e inglés, sincronizados con `users.language`, también en el correo.
  - Diseño con las etiquetas de la landing (`DEC-037`).
- **Commits:** `feat(extension): entrar con un enlace por correo`.
- **Comandos para comprobarlo:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` y los de [«Probar el inicio de sesión»](../supabase/README.md#probar-el-inicio-de-sesión).
- **Resultados obtenidos (2026-12-31):** pasan todas las comprobaciones. Con la extensión cargada en Edge y Brave sin ventana, y Supabase local, pasan 26 comprobaciones del recorrido completo: errores, correo, enlace pulsado desde otra web, sesión, refresco, idioma, cierre, enlace usado o ajeno, sin conexión y sesión caducada. Visto a 320, 360 y 1280 px, en claro y oscuro.
- **Sin probar:** el popup abierto desde el icono de la barra (se probó en una pestaña), Chrome y Opera, lector de pantalla, un correo real en Gmail u Outlook y el proyecto de Supabase de producción, que necesita la configuración de [`12`](12-despliegue-y-operacion.md#1-supabase).
- **Revisor:** pendiente (otra sesión).

### T-011 — Landing de lista de espera

- **Resumen (2026-12-31, sesión Claude Code):** página `es`/`en` con lista de espera, etiquetas colgando en el Hero (bucle y reacción al cursor), cabecera flotante, cambio de idioma sin recargar, escenas de «Cómo funcionará», preguntas frecuentes, pie y teléfono para WhatsApp en el Hero (`DEC-028` a `DEC-031`).
- **Commits:** `c9a7bb8`, `356683d`, `e3469a1`, `27da26b`, `c3d1e1b`, `1a0673e`, `351fe95` y el de los ajustes de `DEC-031`.
- **Comprobar:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `python scripts/verify-docs.py`, `pnpm test:db` y `pnpm dev:landing`.
- **Resultados:** pasan las comprobaciones; sin desplazamiento horizontal a 320 px en Edge y Firefox 162; Lighthouse móvil 92/94 de rendimiento y 100 en accesibilidad, buenas prácticas y SEO. `pnpm test:db` (36) se ejecutó antes de reordenar las ayudas de su prueba.
- **Añadido después:** límite de altas por red (`DEC-032`), política de privacidad en los dos idiomas y ajustes de Vercel. La API real de Supabase está probada. Publicada el 2026-12-31 en <https://nylo.vercel.app>.
- **Sin probar:** lector de pantalla, teléfono real, TikTok, ampliación al 200 %, Chrome, Brave y Opera.

## Bloqueado

### T-005 — Alta de monitor en Shopify

- **Fecha de inicio:** 2026-12-31
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-02, RF-03. Depende de T-004, que sigue en revisión.
- **Alcance:** detección Shopify (`/products/[handle].json`) y extracción inicial; el selector visual y la RPC para volver a elegir están en T-005.1. Antes, comparar `/products/[handle].js` y `.json` en varias tiendas reales: cuál incluye `available` por producto y variante, y en qué formato da cada uno el precio (puede cambiar entre los dos). Resolver el respaldo del caso borde 1 (un monitor Shopify no tiene `css_selector`). La URL canónica descarta `?variant=` y se lee la primera variante: avisar si el usuario estaba viendo otra
- **Motivo del bloqueo (2026-12-31):** Shopify limita y restringe la lectura automática de sus tiendas ([riesgo](03-arquitectura.md#lectura-automática-de-tiendas-shopify)). Afecta también a T-006.
- **Qué falta:** la respuesta de Shopify a la autorización pedida el 2026-12-31 (`IDEA-015`); hasta tenerla, ninguna petición a sus tiendas.
- **Comparación de `.js` y `.json`:** sin hacer en tiendas reales; todas respondieron 429, también de una en una y con la identidad de Nylo. La documentación oficial de `.js` muestra `available` en producto y variantes, y un precio entero (`12900`), al parecer en céntimos. Falta comprobar `.json`.

## Hecho

### T-002 — Supabase local

- **Fecha de paso a revisión:** 2026-12-30
- **Agente:** sesión Claude Code.
- **Requisitos:** RF-01, RF-06.
- **Qué se hizo:**
  - CLI de Supabase como dependencia de desarrollo y `supabase/config.jsonc`. Solo se arranca la base de datos (`DEC-022`).
  - La suite de migraciones corre sin cambios en PGlite (`npm test`) y en Supabase real (`npm run test:db`). La segunda usa una dirección local fija y se niega a empezar si la base no es la de Nylo.
  - Dos pruebas solo para Supabase real: dos altas simultáneas al límite de cuota, y alta y cambio de correo con el rol de Auth.
- **Commits:** `test(supabase): probar las migraciones en Supabase local` y `perf(supabase): agilizar las políticas y fijar search_path`.
- **Comandos para comprobarlo:** los de [`supabase/README.md`](../supabase/README.md#puesta-en-marcha-local).
- **Resultados obtenidos (2026-12-30):** Postgres 17.12 de Supabase aplica `0001` y `0002`, también tras `db reset`; 29 pruebas pasan 7 de 7 veces. Sin el bloqueo de fila, la prueba de altas simultáneas falla, como debe.
- **Ampliada a petición de Miguel:** `0003_tune_policies_and_functions.sql` corrige los nueve avisos de `supabase db advisors` (seis políticas RLS recalculaban `auth.uid()` en cada fila y tres funciones no fijaban `search_path`). El acceso permitido no cambia. Aplicada sobre la base existente y desde cero: sin avisos, y 31 pruebas pasan 4 de 4 veces. Las dos pruebas nuevas fallan sin la migración.
- **Sin probar:** el registro real con Google o Magic Link y el acceso por la API, que necesitan los servicios de Auth y API (T-004).
- **Bloqueo resuelto (2026-12-30):** se instaló Docker Engine en Ubuntu (WSL) con permiso de Miguel.
- **Revisor:** aprobada el 2026-12-30 por una sesión Claude Code que no implementó la tarea (la misma que instaló el motor).
- **Comprobado en la aprobación:** Postgres 17.12 aplica `0001` a `0003`; 31 pruebas pasan 7 de 7 veces y tras `db reset`; sin el bloqueo de fila falla la prueba de altas simultáneas; `supabase db advisors` no da avisos.

### T-003 — Dominio compartido

- **Fecha de paso a revisión:** 2026-12-30
- **Agente:** sesión Claude Code. Se empezó con T-001 aún en revisión, a petición de Miguel.
- **Requisitos:** RF-02, RF-05, RF-06.
- **Qué se hizo:** en `packages/shared`, lectura, comparación y presentación de precios; reglas de alerta y estado de stock; límites por plan, con una prueba que los compara con el SQL; URL y lectura de producto de Shopify.
- **Se aparta del pseudocódigo del PDF en:** `DEC-020` y `DEC-021`.
- **Corregido tras la primera devolución** (detalle en el commit `bd7a0b9`):
  1. Solo separan miles los espacios de la misma línea y los apóstrofos: `$15⏎100`, `29⏎100 reseñas` y `Talla 42⇥150 €` dan `INVALID_PRICE` (T-PRICE-17).
  2. [`09`](09-internacionalizacion.md#formatos-por-locale) remite a `formatPrice` en lugar de `Intl.NumberFormat`.
- **Límite conocido:** `iPhone 15 999 €` se lee como `15999`, porque un espacio normal también separa miles. Se mitiga en T-005.
- **Commits:** en `origin/dev`, con ámbitos `precios`, `alertas`, `planes` y `shopify`.
- **Comandos para comprobarlo:** `npm test`, `npm run lint` y `npm run typecheck`.
- **Resultados obtenidos (2026-12-30):** 167 pruebas pasan, incluidas todas las `T-PRICE` y `T-ALERT`.
- **Sin probar:** respuestas de tiendas Shopify reales. Si no publican `available`, la función devuelve `null` y la regla `STOCK` necesitará otra fuente (T-005).
- **Revisor:** aprobada el 2026-12-30 por una sesión Claude Code que no implementó la tarea.
- **Comprobado en la aprobación:** en un clon de `6339bf1` pasan lint, tipos, 169 pruebas, build y `verify-docs.py`; los textos con números en varias líneas, columnas o repetidos dan `INVALID_PRICE` (`DEC-021`).

### T-000 — Documentación técnica, árbol y migración inicial

- **Historial:** implementada por una sesión opencode; devuelta una vez el 2026-12-30 (8 cambios, detalle en el commit `66bea4a`); corregida el mismo día por la sesión Claude Code que la había revisado, a petición de Miguel; devuelta por segunda vez (1 cambio, detalle en el commit `e82f42c`) y corregida por esa misma sesión. **Una tercera devolución la bloquea.**
- **Requisitos:** RF-05, RF-06, RNF-02.
- **Qué se corrigió:**
  1. Bajar de plan ya no bloquea el motor: la cuota se valida solo al crear, activar o cambiar la frecuencia, y los sobrantes se pausan.
  2. El cliente no puede escribir `last_checked_at`, `last_value` ni los reintentos.
  3. `email` se sincroniza desde Auth y `telegram_chat_id` lo escribe solo el servidor.
  4. El alta bloquea la fila del usuario antes de contar.
  5. `1.299 €` se lee como 1 299 y en español se muestra con espacio y coma: `1 299,50` (`DEC-020`).
  6. Tres reintentos automáticos en `ERROR` (`DEC-017`).
  7. Evento de pago y cambio de plan en una sola transacción (`DEC-018`).
  8. Monitor e historial inicial en una sola transacción (`DEC-018`).
  9. Segunda devolución: la prueba de bajada de plan fija un `created_at` distinto para cada monitor. Con fechas iguales falla como en la CI; con fechas distintas pasó 12 de 12 veces.
- **Commits:** los originales `096b046`, `27d94b0`, `4e503f7`, `3d9bfd4` y `fix(supabase): corregir cuotas, permisos y cobros` y `test(supabase): fijar las fechas de la prueba de bajada de plan` (ver `git log`).
- **Comandos para comprobarlo:** `npm test` y `python scripts/verify-docs.py`.
- **Resultados obtenidos (2026-12-30):** 136 pruebas pasan, 27 de ellas sobre las migraciones en PGlite.
- **Sin probar:** el punto 4 con dos conexiones a la vez (PGlite solo admite una) y las migraciones en Supabase real; quedan en T-002.
- **Revisor:** aprobada el 2026-12-30 por una sesión Claude Code que no implementó ni corrigió la tarea.
- **Comprobado en la aprobación:** CI de `cbd23a2` en verde; en un clon limpio pasan las 136 pruebas y `verify-docs.py`; las pruebas de migraciones pasaron 10 de 10 veces.

### T-001 — Infraestructura del repositorio

- **Fecha de paso a revisión:** 2026-12-30
- **Agente:** sesión Claude Code (implementación; revisada por otra sesión). Se empezó antes de revisar T-000 a petición de Miguel.
- **Requisitos:** RNF-01, RNF-04.
- **Qué se hizo:**
  - Scaffold Vite, React y TypeScript con workspaces, y remoto `origin` con `main` y `dev`.
  - Hooks `commit-msg` y `pre-commit` en `.githooks/`, que `npm install` activa, y hook Stop de Claude Code.
  - Lint con oxlint (`DEC-015`), que rechaza `any` y textos visibles sin i18n en JSX.
  - Pruebas con Vitest: paridad i18n, versión frente a `CHANGELOG.md` y manifiesto, y lógica de los hooks.
  - CI en GitHub Actions; versión `0.1.0` en `package.json` y `CHANGELOG.md`, sin etiqueta hasta publicarla.
- **Corregido tras la primera devolución** (detalle en el commit `e82f42c`):
  1. El título del panel reserva sitio para la cola de la «y»; visto a 320, 390 y 1280 px, en claro y oscuro.
  2. `engines` y `README.md` piden Node 24.2 o superior. Con una versión anterior, `npm install` avisa pero no se detiene.
  3. «Siguientes pasos» del `README.md` enlaza al tablero y al estado.
- **Commits:** en `origin/dev`, desde `build(repo): añadir scaffold Vite y React con workspaces` hasta `fix(dashboard): separar el título del lema y exigir Node 24.2` (ver `git log`).
- **Comandos para comprobarlo:**

  ```sh
  npm ci
  npm run lint && npm run typecheck && npm test && npm run build
  python scripts/verify-docs.py
  git config core.hooksPath   # .githooks
  ```

- **Resultados obtenidos (2026-12-30):** todo pasa en local (136 pruebas). Cada hook se probó con un caso válido y otro que debe bloquear.
- **Revisor:** aprobada el 2026-12-30 por una sesión Claude Code que no implementó ni corrigió la tarea.
- **Comprobado en la aprobación:** En un clon limpio pasan `npm ci`, lint, tipos, pruebas y build; el hook rechaza un mensaje no válido; panel y popup vistos a 320, 390 y 1280 px en claro y oscuro, y la extensión cargada en Edge headless (no en Chrome, Brave ni Opera).
