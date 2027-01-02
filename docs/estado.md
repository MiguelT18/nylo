# Estado del proyecto

> Foto del presente. Se reescribe; no acumula historial. Fecha: 2027-01-02.

## Fase actual

**Fundaciones documentales completadas; T-000 a T-003 aprobadas; T-004 en revisión.** El repositorio contiene la documentación técnica derivada del PDF fuente, el árbol de directorios del MVP, la migración inicial de Supabase, los diccionarios i18n base y la ficha de verificación documental. `main` y `dev` están publicadas en `origin` (`git@github.com:MiguelT18/nylo.git`), con hooks y CI. Existe `package.json` raíz con workspaces y un scaffold Vite + React + TypeScript del panel y del popup de la extensión; hay lint, pruebas y versión `0.1.0`. La landing de lista de espera está programada en `landing/` y en revisión (T-011); está publicada en <https://nylo.vercel.app>. La extensión ya permite entrar con un enlace por correo y elegir qué vigilar en una tienda que no sea Shopify y el motor de revisión está programado, sin desplegar.

## Fuente de verdad

- [`docs/fuente/Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf`](fuente/Documentación%20Técnica%20y%20Plan%20de%20Ejecución%20-%20Extensión%20Monitor%20E-com%20B2B.pdf) (solo lectura).
- Requisitos del MVP: [`docs/02-requisitos.md`](02-requisitos.md).
- Estado de tareas: [`docs/tablero.md`](tablero.md).
- Mapa de documentación: [`docs/README.md`](README.md).

## Qué existe

| Área | Estado |
|---|---|
| Documentación (`docs/01`–`14`, ADRs, trazabilidad, proceso) | Completa para el MVP |
| Árbol de directorios (`extension/`, `dashboard/`, `packages/shared/`, `supabase/`, `scripts/`, `.github/`) | Creado con READMEs de módulo y `.gitkeep` |
| Esquema SQL y RLS (`supabase/migrations/0001` a `0010`) | Probado con PGlite (`pnpm test`) y en Supabase local (`pnpm test:db`). **De `0007` a `0010` no están en producción:** esperan la autorización de Miguel y deben aplicarse antes de desplegar el panel o la extensión |
| Diccionarios i18n `es`/`en` en extensión y panel | Creados, con paridad verificada; la extensión ya cambia de idioma |
| Script de verificación documental (`scripts/verify-docs.py`) | Creado y ejecutado |
| Repositorio Git (`.git`, `main`, `dev`) | Publicado en `origin`; hooks en `.githooks/`, hook Stop en `.claude/settings.json` y CI en `.github/workflows/ci.yml` |
| `package.json` raíz, workspaces y scaffold Vite/TypeScript | Creado: scripts `dev`, `dev:extension`, `build`, `typecheck`, `test` (Vitest) y `lint` (oxlint); panel en `:5180` y popup en `:5181` |
| Dominio compartido (`packages/shared`) | Precios, alertas, planes y Shopify con pruebas (T-003); stock en ocho idiomas y «no lo sé» ante la duda (T-013, en revisión); la extensión usa los límites de plan |
| Landing (`landing/`, Astro) | Página `es`/`en`, formulario y lista de espera en la base; con arte, animaciones, página de gracias, política de privacidad fechada sola y pie de contacto; publicada en Vercel desde `main` |
| Extensión | Inicio de sesión con enlace mágico, sesión, idioma y pantalla de cuenta (T-004, en revisión); el popup muestra esqueletos mientras carga (`DEC-041`). Selector visual: se elige el precio o el stock en la página y se guarda (T-005.1, en revisión) |
| Panel | Lista y detalle programados con el estilo de la landing, que a Miguel le gusta (`DEC-043` a `DEC-057`); «Tus productos» separa en marcha, con error y en pausa, y permite poner foto, editar, pausar, reanudar y eliminar desde un menú de tres puntos. «Revisar ahora» llama al motor (T-007.4, en revisión). Se entra con enlace mágico y el plan de la cabecera abre la cuenta, el idioma y la salida (T-007, en revisión) |
| Edge Functions | `check-monitors` programada y probada en local, sin desplegar (T-006, en revisión); falta el webhook de cobros (T-008) |

## Siguiente paso

1. Revisar T-004 (inicio de sesión), T-005.1 (selector visual), T-006 (motor), T-007 (panel), T-011 (landing), T-013 (lectura de stock) y T-014 (20 tiendas) en otra sesión.
2. Desplegar el motor, con autorización de Miguel: migraciones, secretos, función y cron ([pasos](12-despliegue-y-operacion.md#3-programación-del-motor-de-revisión)). Necesita su cuenta de Resend y, para Telegram, un bot y T-015. En la [prueba de T-014](11-pruebas-y-validacion.md#prueba-con-20-tiendas-que-no-son-shopify-t-014) se leyó el precio en 18 de 20 tiendas.
3. Autorización de Miguel para aplicar de `0007` a `0010` en producción, antes de desplegar el panel o la extensión.
4. **Respuesta de Shopify**, que bloquea T-005: la autorización se pidió el 2026-12-31 y no hay plazo ([riesgo](03-arquitectura.md#lectura-automática-de-tiendas-shopify)). Mientras tanto, **ninguna petición a tiendas Shopify, tampoco de prueba**. El botón de Google (T-012, en revisión) está hecho y oculto: falta que Miguel cree las credenciales ([pasos](12-despliegue-y-operacion.md#1-supabase)).

## Pendientes

- Implementar alta en Shopify, webhook MoR y vinculación de Telegram (T-005, T-008 y T-015).
- Decidir si el motor consulta el `robots.txt` de cada tienda antes de leerla; hoy no lo hace.
- Preparar Auth en producción antes de usar la extensión o el panel con él: dirección de vuelta, plantillas y SMTP ([`12`](12-despliegue-y-operacion.md#1-supabase)).
- Landing: dominio propio (T-011).
- Validación con 10 tiendas Shopify y 5 no Shopify; envío a Chrome Web Store (T-009).
- Definir el alcance de «múltiples alertas» y «3 usuarios» para `AGENCY` (ver [`decisiones.md`](decisiones.md)).

## Decisiones recientes

- **DEC-001:** stack TypeScript + React + Vite (MV3), Supabase, Edge Functions/Cloudflare Workers, Telegram + Resend, Vercel, MoR (según PDF).
- **DEC-002:** el PDF fuente se conserva en `docs/fuente/` y es la referencia de solo lectura.
- **DEC-003:** `Nylo` es el nombre de trabajo; las alternativas del PDF quedan en [`13-identidad-y-go-to-market.md`](13-identidad-y-go-to-market.md).
- **DEC-027:** el repositorio usa pnpm.

Detalle en [`docs/decisiones.md`](decisiones.md).

## Riesgos y supuestos

- Selectores CSS frágiles y bloqueo de `.json` en Shopify: cubiertos por fallback y estado `ERROR`, pendientes de validar con tiendas reales.
- Acuerdo de Partner de Shopify, sección 2.5.10: por revisar qué supone para Nylo ([riesgo](03-arquitectura.md#lectura-automática-de-tiendas-shopify)).
- `AGENCY` multi-usuario requiere `workspace_members`; no bloquea el MVP de un usuario, sí su venta como multi-usuario (supuesto).
- La lista de espera limita las altas por red, no un envío masivo repartido entre muchas direcciones (`DEC-032`).
- `pnpm audit` puede avisar de dependencias de Astro que procesan SVG al compilar; corregirlas hoy exige bajar Astro de versión (visto con `npm audit`, sin entradas de terceros).
- El MoR aún no está elegido; la interfaz de webhook es agnóstica (`MOR_PROVIDER`).
- Costo casi cero asumido en capas gratuitas de Supabase/Vercel/Resend durante la validación (supuesto de RNF-04).

## Comandos y comprobaciones disponibles

Desde la raíz:

```sh
pnpm install
pnpm dev                # panel Vite en http://localhost:5180
pnpm dev:extension  # vista previa web del popup en http://localhost:5181
pnpm dev:landing    # landing en Astro en http://localhost:5182
pnpm test               # vitest
pnpm test:db        # migraciones en Supabase local (ver supabase/README.md)
pnpm lint               # oxlint
pnpm typecheck          # TypeScript estricto en los workspaces y en scripts/
pnpm build              # shared + panel + extensión; salidas en dashboard/dist y extension/dist
python scripts/verify-docs.py
```

Los puertos `5180` a `5182` se eligieron para no chocar con otros proyectos Vite locales.

Para probar la extensión como extensión: `pnpm build` y cargar `extension/dist` en Chrome, Brave u Opera. `pnpm dev:extension` solo sirve el popup como vista previa web.

Resultado de la última ejecución (2027-01-02): `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm build` pasan. La landing se probó en Edge y Firefox 162 sin ventana, de 320 a 1280 px, con las respuestas de la base simuladas.

## Lo que no se pudo probar

- El motor con tiendas reales, desplegado en Supabase y con envíos reales (T-006).
- Entrar con Google (T-012) y con un correo real en Gmail u Outlook.
- La extensión en Chrome y Opera, y el popup desde el icono de la barra (T-004 se probó en Edge y Brave sin ventana).
- Landing: lector de pantalla, teléfono real, navegador interno de TikTok, ampliación al 200 % y Chrome, Brave, Opera o Safari.
- Flujos reales de producto (alta de monitores, alertas y cobros)
- Panel: teléfono real, lector de pantalla y navegadores distintos de Edge.
