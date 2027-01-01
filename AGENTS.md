# Nylo — instrucciones para agentes de IA

Monitor de precios y stock para e-commerce: extensión Chrome (Manifest V3, React + TypeScript + Vite), panel web (React + TypeScript + Vite en Vercel), landing pública (Astro), Supabase (Auth, PostgreSQL, RLS y Edge Functions), alertas por Telegram y Resend, y cobros con Merchant of Record. El propietario es Miguel. La documentación y la interfaz se escriben en español; los identificadores de código y las claves i18n, en inglés.

**Regla del proyecto:** primero se especifica, después se programa. El PDF de [`docs/fuente/`](docs/fuente/) es la fuente de verdad; lo que no está en él se marca como **decisión derivada** o **supuesto**. El alcance del MVP son solo los requisitos de [`docs/02-requisitos.md`](docs/02-requisitos.md). Se trabaja **una tarea a la vez**.

## Antes de empezar

1. Lee este archivo y [`docs/README.md`](docs/README.md).
2. Lee [`docs/estado.md`](docs/estado.md) (foto actual, siguiente paso y pendientes) y [`docs/tablero.md`](docs/tablero.md) (única fuente del estado de las tareas). Si aún no existen, créalos como parte de tu primera tarea de proceso.
3. Abre solo los documentos que afecten a tu tarea:

| Si tocas… | Lee / actualiza |
|---|---|
| Requisitos, flujos, criterios de aceptación | `docs/02-requisitos.md`, `05-procesos-de-negocio.md`, `06-logica-precios-y-alertas.md`, `07-casos-borde.md`, `trazabilidad.md` |
| Arquitectura o una decisión técnica | `docs/03-arquitectura.md`, `docs/adr/`, `docs/decisiones.md` |
| Esquema, RLS, idempotencia | `docs/04-modelo-de-datos.md`, `supabase/migrations/` |
| Planes, cuotas o permisos | `docs/08-planes-y-cuotas.md` |
| Textos o formatos localizados | `docs/09-internacionalizacion.md` |
| Plan, sprint o prioridades | `docs/10-plan-de-ejecucion.md`, `docs/estado.md`, `docs/tablero.md` |
| Pruebas y validación | `docs/11-pruebas-y-validacion.md` |
| Despliegue, entornos y secretos | `docs/12-despliegue-y-operacion.md` |
| Marca, posicionamiento y contenido | `docs/13-identidad-y-go-to-market.md` |
| Landing de lista de espera (`landing/`, Astro) | `docs/14-landing-lista-de-espera.md`, `docs/adr/0006-landing-en-astro.md` |

`docs/fuente/` es solo lectura: no se edita el PDF original. Los identificadores de requisitos (`RF-01`…, `RNF-01`…), procesos (`P1`…`P3`) y ADR (`0001`…) se conservan tal cual. Las fechas van en formato `AAAA-MM-DD`.

## Proceso de trabajo (obligatorio)

Los agentes trabajan en **ciclo continuo** con sprints, tablero Kanban y revisión por otra sesión.

| Rol | Qué hace | Qué no hace |
|---|---|---|
| **Desarrollador** | Toma la primera tarea «Por hacer» del sprint activo, la implementa por commits y la pasa a «En revisión» con un resumen | Revisar su propio trabajo; cambiar decisiones aprobadas; salirse del alcance de la tarea |
| **Revisor** | Comprueba la tarea con la lista de abajo y la aprueba («Hecho») o la devuelve («Por hacer») con lo que falta | Implementar la tarea; aprobar sin ejecutar las comprobaciones |
| **Planificador** | Al cerrar el sprint, resume lo hecho, propone el siguiente y actualiza `docs/estado.md` | Empezar una etapa sin cumplir su criterio de paso |

Puede ser el mismo programa en sesiones distintas, pero **quien revisa nunca es la misma sesión que implementó**.

Columnas del tablero: **Por hacer**, **En curso** (con fecha y agente), **En revisión** (resumen, commits, comandos para comprobarlo), **Bloqueado** (motivo y qué falta), **Hecho** (fecha y quién revisó). El sprint activo y su objetivo van al principio.

### El ciclo

1. Lee `docs/estado.md`, `docs/tablero.md` y este archivo.
2. Si hay algo en «En revisión», revísalo primero.
3. Si no, toma la primera tarea de «Por hacer» del sprint activo, pásala a «En curso» con la fecha e impleméntala.
4. Al terminar, pásala a «En revisión» con: qué se hizo, commits, comandos para comprobarlo y resultados.
5. Revisión aprobada → «Hecho» y, si sus commits publican algo, el revisor publica la versión. Con cambios → vuelve a «Por hacer» con la lista de cambios.
6. Fin del sprint: el planificador escribe el resumen y propone el siguiente. Si se termina una etapa, se comprueba su criterio de paso y se espera la decisión de Miguel.
7. Vuelta al paso 1.

### Definición de hecho

- [ ] Hace lo que pide la tarea y cumple sus criterios de aceptación (con su `RF`/`RNF`).
- [ ] Pasan `pnpm test`, `pnpm typecheck`, `pnpm lint` y `pnpm build` (los que existan; si aún no hay scripts, se crean en la tarea de configuración inicial).
- [ ] Hay pruebas nuevas para lo nuevo, incluidos los casos límite de `docs/11-pruebas-y-validacion.md`.
- [ ] Si cambió el esquema, hay migración nueva, probada en local, con RLS y pruebas.
- [ ] Los documentos afectados están al día (tabla de «Mantener el contexto al día»).
- [ ] `package.json` coincide con la primera versión de `CHANGELOG.md` y, si se publica, la etiqueta `vX.Y.Z` existe.
- [ ] Commits pequeños con Conventional Commits, subidos a `origin/dev`.
- [ ] No se tocó `.env`, ni se usaron credenciales de producción, ni se enviaron alertas/cobros reales sin autorización.
- [ ] La UI se revisó renderizada (320–390 px y escritorio, claro y oscuro) y la extensión en Chrome, Brave u Opera cuando corresponda.

### Cuándo se para y se avisa a Miguel

- Una tarea vuelve de revisión **3 veces**: se marca «Bloqueado» con el motivo.
- Hace falta una decisión que cambie algo ya aprobado, o datos, cuentas o credenciales de Miguel.
- Algo es irreversible: migrar producción, publicar en Chrome Web Store, enviar mensajes reales, cobrar, borrar datos o reescribir historia.
- Falla el `git push` o fallan las pruebas por algo ajeno a la tarea.

No crees cuentas ni contrates servicios: las claves y cuentas las crea y las pone Miguel en `.env`.

## Comandos

**Usa siempre pnpm** (`DEC-027`), **nunca `npm`, `npx` ni `yarn`**: `pnpm add` para añadir dependencias, `pnpm exec` para herramientas del proyecto y `pnpm dlx` para las que no están instaladas. No subas `package-lock.json` ni `yarn.lock`. El repositorio tiene los workspaces de `pnpm-workspace.yaml` (`packages/shared`, `packages/session`, `extension`, `dashboard` y `landing`), un scaffold Vite + React + TypeScript y la landing en Astro. Los comandos disponibles hoy, desde la raíz, son:

```sh
pnpm install
pnpm dev                # panel Vite en http://localhost:5180
pnpm dev:extension  # vista previa web del popup en http://localhost:5181
pnpm dev:landing    # landing en Astro en http://localhost:5182
pnpm test               # vitest: i18n, versión, hooks, dominio y migraciones con PGlite
pnpm lint               # oxlint; cualquier aviso cuenta como error
pnpm typecheck          # TypeScript estricto en los workspaces y en scripts/
pnpm build              # todos los workspaces; salidas en dashboard/dist, extension/dist y landing/dist
```

`pnpm install` activa los hooks de `.githooks/` (`commit-msg` valida el mensaje; `pre-commit` bloquea archivos prohibidos y, si hay código, ejecuta lint, tipos y pruebas). `.claude/settings.json` añade el hook Stop, que avisa una vez si queda algo sin confirmar o subir. La CI (`.github/workflows/ci.yml`) repite las comprobaciones en `dev`, `main` y los PR. Para probar la extensión como extensión, ejecuta `pnpm build` y carga `extension/dist` en Chrome, Brave u Opera; `pnpm dev:extension` solo sirve el popup como vista previa web.

Supabase se desarrolla y se prueba siempre contra la base **local**; producción solo recibe migraciones ya probadas:

```sh
docker-up              # enciende Docker Engine
pnpm supabase db start  # solo Postgres; crea la base y aplica las migraciones
pnpm test:db        # la suite de migraciones en Supabase real; borra los usuarios locales
pnpm supabase db reset  # recrea la base desde cero
pnpm supabase stop
docker-down            # salvo que haya otros contenedores en uso
supabase functions serve
supabase gen types typescript --local > packages/shared/src/types/database.types.ts
supabase db push       # solo con autorización expresa y tras probar la migración en local
```

**Docker solo desde la terminal, nunca Docker Desktop** (`DEC-022`): no ejecutes `docker desktop start` ni abras su aplicación. El motor es Docker Engine en Ubuntu (WSL). `docker-up` lo enciende y `docker-down` lo apaga (están en `%USERPROFILE%\.local\bin`; en Git Bash, `cmd.exe //c docker-up.cmd`). Escucha solo en `127.0.0.1:2375`, sin contraseña: **nunca lo abras a la red**. Los programas lo encuentran con `DOCKER_HOST=tcp://127.0.0.1:2375`; una terminal abierta antes de la instalación necesita definirla. Un volumen con ruta `C:\` no funciona: usa `wsl docker compose` desde la carpeta del proyecto. La instalación está en [`docs/12`](docs/12-despliegue-y-operacion.md#docker-local-sin-docker-desktop). Se arranca solo la base de datos. Si una prueba necesita otro servicio de Supabase, dile antes a Miguel cuál y por qué (`DEC-022`).

Si un script no existe todavía, no lo inventes en el resumen: créalo en la tarea de infraestructura que corresponda. Los comandos de despliegue y secretos están en `docs/12-despliegue-y-operacion.md` y solo se ejecutan con autorización.

## Mapa del proyecto

```text
extension/          # extensión Chrome/Brave/Opera MV3: popup, content script (selector), service worker, i18n
dashboard/          # panel web en Vercel: login, monitores, historial, facturación
landing/            # web pública en Astro: lista de espera (T-011)
packages/shared/    # dominio puro en TypeScript: precios, alertas, cuotas, Shopify y tipos
packages/session/   # acceso con enlace mágico y cuenta, común a la extensión y el panel
supabase/
├── migrations/     # esquema, enums, triggers, RLS e idempotencia; una migración por cambio
├── functions/      # Edge Functions: check-monitors, mor-webhook y _shared (alertas, Shopify)
└── tests/          # pruebas de RLS, procesos y casos borde
scripts/            # herramientas del repositorio (seed, validación, contexto, versiones)
docs/               # especificación, ADR, trazabilidad y documentación de proceso
```

Referencia completa: [`docs/03-arquitectura.md`](docs/03-arquitectura.md) y [`docs/04-modelo-de-datos.md`](docs/04-modelo-de-datos.md). Los datos y permisos se autorizan de verdad con **RLS en la base** y reglas del servidor; nunca confíes en validaciones solo de la UI. La lógica de dominio pura vive en `packages/shared/` y no depende del navegador ni de Supabase. Toda tabla nueva lleva RLS y cada cambio de esquema va en una migración nueva: nunca edites una migración ya aplicada.

## Git, commits y push (obligatorio)

- `main` es **producción**; `dev` es la rama de trabajo. Todos los cambios de agentes se hacen en `dev`; si estás en otra rama, cambia a `dev` antes de editar. `main` solo se actualiza cuando Miguel lo pide explícitamente.
- **Al terminar cualquier tarea que cambie archivos, haz commit en `dev` y push a `origin/dev` sin preguntar.** Nunca termines una tarea ni una sesión con cambios sin commit o commits sin subir. El hook Stop de Claude Code debe bloquearlo si queda algo pendiente.
- Si la carpeta aún no tiene `.git`, la primera tarea de infraestructura inicializa el repositorio en `main`, crea `dev`, activa los hooks (`.githooks/commit-msg`, `.githooks/pre-commit` y comprobación de cierre) con `git config core.hooksPath .githooks` y hace el primer push. A partir de ahí se trabaja siempre en `dev`.
- **Commits pequeños**, uno por porción con sentido propio (un módulo con sus pruebas, un documento, un ajuste de configuración). Cada commit deja el proyecto funcionando.
- Añade **solo los archivos de tu commit** (`git add <archivos>`), nunca `git add -A` ni `git commit -a`. Si hay cambios ajenos sin confirmar, no los incluyas y avisa. Nunca descartes, reviertas ni pises cambios de otro agente (`git checkout --`, `git restore`, `git stash`, `reset`).
- Antes de confirmar deben pasar las comprobaciones de la tarea. Si algo falla, no hay commit: avisa qué falló. Si solo cambiaste documentación o comentarios, no hace falta ejecutar build.
- **Mensaje con Conventional Commits:** tipo y ámbito en inglés estándar, descripción en español, en imperativo y en minúscula, sin punto final; primera línea de 72 caracteres como máximo. Cuerpo opcional tras una línea en blanco explicando el porqué.
  - **Tipos:** `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`.
  - **Ámbitos habituales:** `extension`, `dashboard`, `landing`, `shared`, `supabase`, `auth`, `motor`, `alertas`, `precios`, `planes`, `shopify`, `i18n`, `mor`, `docs`, `contexto`, `version`.
  - **Cambio incompatible:** `!` tras el tipo/ámbito o un pie `BREAKING CHANGE: <qué cambia y qué hacer>`.
  - Ejemplos: `feat(extension): detectar producto de Shopify por json`, `fix(alertas): no duplicar avisos si Telegram reintenta`, `docs(adr): registrar la decisión del MoR`.
- Dominio y documentación van en el **mismo commit** que el cambio que describen. No dejes la documentación para un commit final aparte.
- Haz `git push` después de cada commit. Si el push se rechaza, `git pull --rebase origin dev` y vuelve a intentar; si hay conflictos, para y avisa. **Nunca** uses `--force` ni reescribas commits o etiquetas ya subidos.
- Nunca subas `.env`, tokens, credenciales ni nada de `datos/` o de `node_modules/`.

## Versionado estricto (obligatorio)

Se sigue **SemVer estricto** (`X.Y.Z`) y etiquetas `vX.Y.Z`. La versión vive en el `package.json` raíz (o en el paquete que corresponda si se define un único lugar), en la primera sección de `CHANGELOG.md` y en la etiqueta de Git. Se empieza en `0.x`; `1.0.0` solo cuando Miguel declare el producto estable o MVP.

- **Qué cifra sube**, según los commits desde la última etiqueta: `feat` → menor; `fix` o `perf` → parche; incompatible → mayor (mientras sea `0.x`, sube la menor). Solo `docs`, `test`, `chore`, `ci`, `build`, `style` o `refactor` → no se publica versión.
- **Una versión por publicación o deploy, no por commit.** Compara con la versión de producción (`git show origin/main:package.json`). Si `dev` ya va por delante con una versión pendiente, tu cambio **reutiliza esa versión** y solo la sube si su tipo es más alto que el salto pendiente. Varias notas y funcionalidades pueden compartir versión.
- **Cuándo se publica:** cuando el revisor aprueba la tarea y el cambio pasa a producción o despliegue, o cuando Miguel lo pide. Al publicar:
  1. Calcula la versión según los commits desde la última etiqueta (con el script de versiones si existe; si no, a mano).
  2. Pon esa versión en el `package.json` correspondiente y abre una sección `## [X.Y.Z] · AAAA-MM-DD · Título` al principio de `CHANGELOG.md` con lo que notará el usuario (Añadido / Cambiado / Corregido / Eliminado).
  3. Commit `chore(version): publicar X.Y.Z`.
  4. Crea la etiqueta anotada `vX.Y.Z` (si existe workflow de publicación, la crea él; no dupliques etiquetas ni avisos a mano).
  5. `git push --follow-tags`.
- **El CHANGELOG lo leen los usuarios:** escríbelo en lenguaje claro, sin nombres internos de módulos o funciones innecesarios.
- `pnpm test` debe fallar si el `package.json` no coincide con la primera versión de `CHANGELOG.md`.
- Nunca muevas ni borres una etiqueta ya subida. Si una versión salió mal, se corrige con otra nueva.
- Lo que no se nota (refactor, docs, CI, tests) no sube versión. Los cambios que un usuario nota deben quedar reflejados en el `CHANGELOG` en la siguiente publicación, en el mismo commit si ya hay una versión pendiente.

## Mantener el contexto al día (obligatorio)

Hazlo en la misma tarea que el cambio, antes de darla por terminada.

| Si cambia… | Actualiza |
|---|---|
| Algo en `extension/`, `dashboard/`, `packages/shared/`, `scripts/` o configuración | `docs/estado.md` |
| Un requisito, flujo, regla de precios/alertas o caso borde | `docs/02`, `05`, `06` o `07`, y `docs/trazabilidad.md` |
| El esquema o las políticas RLS | `docs/04-modelo-de-datos.md` y migración nueva |
| Una decisión aprobada por Miguel | `docs/decisiones.md` (`DEC-XXX`, fecha, decisión y motivo) |
| Una idea o propuesta nueva | `docs/ideas-y-propuestas.md` (`IDEA-XXX`, estado `Propuesta`, `En análisis`, `Aprobada`, `Descartada` o `Implementada`) |
| Una decisión de arquitectura | `docs/adr/NNNN-…md` (Estado, Fecha, Contexto, Decisión, Alternativas, Consecuencias) |
| El estado de una tarea del plan | `docs/tablero.md` (única fuente del estado) |
| Algo que el usuario notará | `CHANGELOG.md` |
| Un comando, una regla o la forma de trabajar | Este archivo y el `README.md` |

- `docs/estado.md` describe el presente: **se reescribe**, no acumula historial.
- Cada dato vive en un solo documento: enlázalo en vez de copiarlo.
- Lo no confirmado se marcará como **(supuesto)** hasta confirmarlo.
- Los documentos que indiquen `Pendiente` → `Borrador` → `Revisado` → `Aprobado` respetan ese ciclo.

## Convenciones de código y datos

- **Idioma:** respuestas a la persona siempre en español; UI, documentación, comentarios y mensajes de commit en español neutro con tuteo. Identificadores de código, tablas, columnas, claves i18n y tipos en inglés.
- **TypeScript estricto:** sin `any` implícito; tipos de dominio en `packages/shared/src/types`; sin lógica de negocio duplicada entre extensión, panel y Edge Functions: la que sea pura va a `packages/shared`.
- **i18n:** ningún texto visible hardcodeado; todos pasan por `extension/src/i18n/{es,en}.json` y `dashboard/src/i18n/{es,en}.json`. Claves con puntos en inglés (`monitors.checkNow`); valores en el idioma. Las claves deben ser idénticas en `es.json` y `en.json`; hay una prueba de paridad que falla si falta alguna. Idioma por defecto `es`.
- **Estados y reglas** en mayúsculas y como código (`ACTIVE`, `PAUSED`, `ERROR`, `ANY`, `PRICE_DROP`, `STOCK`, `FREE`, `PRO`, `AGENCY`).
- **Precios:** usa la normalización decimal de `packages/shared/src/pricing` (aritmética decimal, no coma flotante binaria; `INVALID_PRICE` si no se puede parsear). No compares precios como texto crudo.
- **Datos falsos:** no inventes clientes, métricas, testimonios, reseñas ni resultados de tiendas. Si hace falta un ejemplo, rótulo como «Ejemplo».
- **Migraciones:** todo cambio de esquema va en `supabase/migrations/NNNN_descripcion.sql` nueva, aplicada y probada en local (incluidas pruebas de RLS e idempotencia) antes de producción.
- **Secretos:** no leas, muestres ni subas `.env`. No pidas tokens en el chat. Las claves `service_role`, `MOR_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, `RESEND_API_KEY` y `CRON_SECRET` nunca llegan al cliente.
- **Cuentas reales:** no crees cuentas ni contrates servicios. No envíes correos, mensajes de Telegram, publicaciones ni cobros reales sin que Miguel lo pida. Prueba con dobles, emuladores o staging.

## Seguridad y límites

- Los datos de cada usuario se aíslan por `user_id` con **RLS** y comprobaciones en servidor; manipular la extensión no puede saltarse cuotas, límites de plan ni permisos.
- Verifica la firma de los webhooks del MoR y procesa por `event_id` de forma **idempotente** antes de cambiar `plan_tier`; un evento repetido no cambia nada dos veces.
- Los límites de plan se aplican en servidor (RLS, triggers y Edge Functions) además de la UI. Un plan ausente o desconocido se trata como `FREE`.
- Nada de scripts remotos en MV3; permisos mínimos; no registres tokens, secretos ni correos completos en logs (usa `{ event, monitor_id, user_id, duration_ms, error_code }`).
- No ejecutes acciones irreversibles ni de producción sin autorización: `supabase db push` a producción, desplegar Edge Functions, publicar en Chrome Web Store, borrar datos, reescribir historia o subir una versión mayor.
- No subas código, capturas, datos de clientes ni secretos a servicios externos de análisis o diseño sin pedirlo. No actives telemetría ni hooks de terceros que envíen datos.

## Interfaz y diseño (obligatorio)

Antes de escribir UI o CSS:

- **Diseño original, no genérico.** Nylo habla de precios, stock, alertas y competencia. Elige una idea concreta de ese mundo y deja que mande en la composición, no como adorno. Comprueba el plan: si la misma pantalla serviría para un banco o una tienda cambiando el título, es genérica y hay que rehacerla.
- **Evita:** la tarjeta centrada con logo, título y formulario sin más; el panel de marca decorativo a un lado; relojes, contadores o cifras de relleno; degradados decorativos (salvo en la landing, `DEC-026`, y la luz coral del panel, `DEC-047`); rótulos en mayúsculas sobre cada título; textos unidos con puntos medios.
- **Jerarquía clara:** en cada panel una sola cosa manda (el estado del monitor, el cambio de precio o la acción que toca) y se nota por tamaño, color, borde o sitio. Si todo destaca, nada destaca.
- **La información se capta mirando, no leyendo:** frases cortas; iconos, cifras y formas antes que párrafos; la explicación larga va en una ayuda que se abre al pedirla.
- **Lo que hay que hacer, junto a dónde se hace:** el paso resaltado lleva dentro sus campos o su botón.
- **Carga con esqueletos (skeleton loading):** si lo que está cargando tiene varios elementos (pantalla, lista, tarjetas, tabla o gráfica), muestra desde el primer momento un esqueleto con la forma de lo que viene; nunca una pantalla en blanco ni solo «Cargando…». Ocupa el mismo espacio que el contenido, se oculta al lector de pantalla (que oye «Cargando…») y su animación se apaga con `prefers-reduced-motion`. Una acción suelta, como enviar un formulario, se indica en su botón.
- **Sin huecos ni saltos:** nada de tarjetas medio vacías; abrir o cerrar algo no mueve ni ensancha lo de al lado.
- **Color nunca como única señal:** estados y alertas llevan icono y texto además de color. Contraste WCAG AA en claro y oscuro; foco visible; `aria-*` correctos en controles personalizados.
- **Antes de darlo por hecho:** míralo renderizado a 320–390 px y en escritorio, en tema claro y oscuro, en Chrome/Brave/Opera; usa capturas y revisa la página en el servidor de desarrollo o el build de staging. Reporta lo que no pudiste probar (p. ej. teléfono real).
- **Transparencia operativa:** todo monitor muestra su estado (`ACTIVE`/`PAUSED`/`ERROR`) y la última revisión exitosa (`last_checked_at`, o «Pendiente» si nunca se revisó); `ERROR` se distingue con icono y texto, nunca solo por color.
- La identidad de marca, nombres y posicionamiento están en `docs/13-identidad-y-go-to-market.md`. El nombre de trabajo es **Nylo**; no lo cambies ni inventes logos sin pedirlo.

### Si tocas páginas públicas del panel o del sitio

- **Landing de lista de espera:** sigue [`docs/14`](docs/14-landing-lista-de-espera.md). Tiene poco texto a propósito; el esfuerzo va en la estética: arte llamativo como fondo del Hero y animaciones con Motion, con CSS puro y componentes propios, letra con `clamp()`, parallax, degradados, cabecera de cristal y mucho espacio, sin saltarse las reglas de esta sección.
- SEO y Core Web Vitals: LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1 en móvil; Lighthouse móvil: Rendimiento ≥ 90 y SEO, Accesibilidad y Buenas prácticas = 100.
- Un solo `<h1>` por página, encabezados en orden, HTML semántico, texto importante renderizado en servidor, `title` y `description` propios, canonical y Open Graph en el layout base (nunca metas sueltos en las páginas).
- Imágenes con dimensiones o `aspect-ratio`; lo que se ve primero no espera JS ni datos lentos; animaciones solo con `transform` y `opacity`; nada de scripts de terceros sin pedirlo.
- JSON-LD solo con datos verdaderos y visibles; nunca calificaciones, reseñas ni cifras inventadas.

## Cierre de sesión (checklist)

1. Pasan las comprobaciones de la tarea; si falla algo, no hay commit y se avisa.
2. Documentación afectada actualizada en el mismo commit.
3. Si la tarea se publica: versión, `CHANGELOG.md`, etiqueta `vX.Y.Z` y push de etiquetas.
4. Todos los archivos propios confirmados y subidos a `origin/dev`; nada de cambios sin confirmar ni commits sin subir.
5. Cerradas todas las ventanas, navegadores de prueba y servidores de desarrollo que abrió la sesión, y Docker apagado. Los que abrió Miguel u otra sesión no se tocan.
6. Resumen a la persona en español: qué se hizo, comandos y resultados, riesgos, pendientes y lo que no se pudo probar.

Nunca revises tu propio trabajo, nunca uses `--force`, nunca subas secretos y nunca dejes trabajo sin subir.
