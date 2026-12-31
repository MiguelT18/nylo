# 14 — Landing de lista de espera

> **Estado:** diseño aprobado por Miguel (2026-12-31, `DEC-023`). Programada; falta la revisión y los datos para publicarla: tarea `T-011` del [tablero](tablero.md). No está en el PDF fuente. Lo marcado como **recomendación** no lo ha decidido Miguel.

## Objetivo

Que la persona deje su correo. Nada más compite con eso.

El producto no está terminado: la página no lo presenta como disponible, no enlaza a una instalación y no muestra precios. Las preguntas frecuentes resumen qué incluirá el plan gratuito (`DEC-030`). Sin videos por ahora. La landing de lanzamiento, con planes y «Añadir a Chrome», es otra y llega después ([`13`](13-identidad-y-go-to-market.md#lanzamiento)).

## Dónde vive y con qué se hace

- Workspace propio `landing/`, con **Astro** ([ADR 0006](adr/0006-landing-en-astro.md)). `dashboard/` queda para el panel privado.
- Teléfonos con `libphonenumber-js` y banderas de `country-flag-icons`; solo se descargan al pedir el aviso por WhatsApp.
- Textos en `landing/src/i18n/{es,en}.json`, con las mismas reglas que los otros dos. `T-011` amplía a `landing/` la prueba de paridad y `scripts/verify-docs.py`.
- Correos y teléfonos en una tabla nueva de Supabase: migración propia, RLS y sin lectura pública.
- Una dirección por idioma (`/` en español y `/en/` en inglés), para que cada una se renderice y se comparta en el suyo. Al cambiar no se recarga la página y el formulario conserva lo escrito (`DEC-029`).

## Estructura

En este orden y sin secciones extra:

1. **Cabecera:** logo e interruptor de idioma (ES / EN). Sin menú. Flota separada de los bordes, redondeada, y el Hero pasa por detrás (`DEC-029`).
2. **Hero centrado:** «En desarrollo», título, subtítulo, campo de correo, botón «Avísame cuando salga» y la nota «Sin spam» con enlace a privacidad.
3. **Cómo funcionará**, en 3 pasos: señalas un precio, Nylo lo revisa por ti, te avisa nuestro bot (Telegram en los planes de pago; correo en todos). Las escenas se repiten cada pocos segundos y al volver a la ventana.
4. **Preguntas frecuentes:** qué tipo de app será, compatibilidad, si será gratis, tiendas, fecha y datos (`DEC-030`).
5. **Pie:** correo, TikTok, Instagram, Facebook y YouTube (estos dos, «Próximamente») y privacidad. Al bajar, un botón abajo a la derecha vuelve al inicio.

**WhatsApp:** una casilla sin marcar bajo el correo despliega el país (bandera, prefijo y buscador) y el teléfono, que se formatea al escribir. La casilla va encima del botón; cada error aparece bajo su campo. Se envía junto con el correo (`DEC-031`).

**Tras el envío** se pasa a una página aparte (`/gracias`, `/en/thanks`), centrada en una pantalla y sin pie, que confirma el envío y dice si mirar el correo o también WhatsApp. No se indexa (`DEC-033`).

## Estética: aquí va el esfuerzo

La página dice poco, así que lo que la hace memorable son los estilos, el arte y el movimiento. Una versión correcta pero sobria no cumple el encargo.

### Arte del Hero

- El fondo del Hero es una pieza de arte **llamativa**, lo primero que se recuerda de la página.
- Cumple la regla de diseño original de [`AGENTS.md`](../AGENTS.md#interfaz-y-diseño-obligatorio): nace de una idea del mundo de Nylo (precios que cambian, stock que se agota, algo que vigila, un aviso que llega). Los degradados pueden formar parte de la pieza, pero no ser la pieza: un fondo de manchas de color o partículas que serviría para cualquier marca no vale.
- La pieza son **etiquetas de precio colgando**, que se balancean en bucle como péndulos (`DEC-028`, `DEC-029`). Con ratón, los hilos se simulan como cuerdas que se doblan al rozarlos; en el móvil se balancean con CSS hasta que se tocan, y entonces reaccionan igual (`DEC-031`).
- **Recomendación:** que se vea completa como imagen fija y que el movimiento se sume después; que el título y el campo mantengan contraste AA sobre ella en claro y oscuro.

### Animaciones con Motion

- Librería: [Motion](https://motion.dev), paquete `motion`. Se instala en `landing/` con la tarea.
- **Recomendación:** en los bloques fijos, las funciones de Motion para JavaScript desde un `<script>` de Astro; Motion para React solo en la isla del formulario. Así no se carga React para animar texto.
- El movimiento cuenta algo: la entrada del Hero, los 3 pasos (señalar, revisar, avisar) y el cambio del correo al teléfono. No repitas la misma aparición en cada bloque.
- Se aplican los límites de [páginas públicas](../AGENTS.md#si-tocas-páginas-públicas-del-panel-o-del-sitio): solo `transform` y `opacity`, y lo primero que se ve no espera a JS. El título, el campo y el botón nunca empiezan ocultos a la espera de la animación; ojo con `initial={{ opacity: 0 }}`, que sale así en el HTML.
- **Recomendación:** con `prefers-reduced-motion`, arte fijo y cambios inmediatos.

### Estilo visual (`DEC-026`)

- **Tipografía fluida:** todos los tamaños de letra salen de una escala con `clamp()`, guardada en las variables CSS. **Recomendación:** el valor central combina `rem` y `vw` (`clamp(2.5rem, 1.5rem + 5vw, 6rem)`, de ejemplo), porque solo con `vw` el texto no crece al ampliar la página.
- **Parallax:** las capas del arte del Hero se mueven a distinta velocidad al desplazarse, y puede haber algún detalle más abajo. Solo con `transform`, sin secuestrar el desplazamiento y sin mover el título, el campo ni el botón. **Recomendación:** más suave en el móvil y desactivado con `prefers-reduced-motion`.
- **Degradados:** con los colores de la marca, para dar luz y profundidad al arte y a las transiciones entre secciones. Es una excepción, solo para la landing, a la regla general de `AGENTS.md`. No van detrás de texto si bajan el contraste de AA.
- **Glassmorphism en la cabecera:** fija arriba, translúcida y con el fondo desenfocado (`backdrop-filter`), borde fino de luz y el arte asomando por detrás. Sigue llevando solo logo e idioma. **Recomendación:** el efecto se queda en la cabecera, para que sea especial, con un fondo casi opaco donde no haya `backdrop-filter` o se pida menos transparencia.
- **Que respire:** mucho espacio entre secciones y alrededor del Hero, con una escala de espacios también en `clamp()`, líneas de texto cortas y una sola idea por pantalla. Si algo no cabe con aire, se quita o se acorta antes que apretarlo. En el móvil, el aire no empuja el campo ni el botón fuera de la primera pantalla.

### CSS puro y componentes propios

- **CSS puro** (`DEC-025`): sin Tailwind, preprocesadores, CSS-in-JS ni librerías de componentes o de estilos. Colores, tipografía, espacios, sombras y curvas de movimiento salen de variables CSS en un solo archivo; lo demás, en el `<style>` de cada componente de Astro o, en la isla de React, en un CSS Module.
- **Componentes propios:** ningún control se ve con el aspecto del navegador. Esta página necesita campo de correo, botón, selector de idioma, preguntas desplegables, selector de país, campo de teléfono, casilla de permiso y mensajes de error y de éxito.
- Cada uno se diseña con todos sus estados: reposo, cursor encima, foco, pulsado, error, enviando y desactivado, en claro y oscuro. También los avisos de validación: no se usan los globos del navegador.
- **Recomendación:** lo propio es el aspecto y el comportamiento visible; por debajo se conserva el elemento HTML que corresponde (`<input type="email">`, `<button>`, `<input type="checkbox">`). Así siguen funcionando el autocompletado, el teclado de correo del móvil y los lectores de pantalla, que un `<div>` pierde. Donde el navegador no deja dar estilo suficiente, como la lista de prefijos, se construye entero, con teclado y `aria-*`.

### Marca

- Colores y logos: los de [`13`](13-identidad-y-go-to-market.md#logo). Los verdes de `dashboard/src/styles.css` son del placeholder, no de la marca.
- Tipografía: Bricolage Grotesque, servida desde el propio sitio (**recomendación**, para no depender de terceros).
- Modo claro y oscuro.

## Formulario (recomendaciones)

- La mayoría llegará desde TikTok, en el móvil **(supuesto)**: a 320–390 px, el campo y el botón se ven sin bajar, y se prueba también en el navegador interno de la app.
- Teléfono con prefijo de país y casilla de permiso para WhatsApp sin marcar.
- Un correo que ya está en la lista muestra un error bajo el campo y no cambia nada (`DEC-035`).

## Por decidir

| Tema | Por qué importa | Propuesta |
|---|---|---|
| Cómo se envía el aviso por WhatsApp | El stack solo prevé Telegram y Resend (`DEC-001`) | Decidirlo antes del lanzamiento; no bloquea la página |
| Fecha de salida, dominio y perfiles de Facebook y YouTube | La página los enlaza o los menciona; no se inventan | Los aporta o aprueba Miguel |

## Se da por buena cuando

- [ ] Cumple la estructura, sin secciones añadidas, en `es` y `en`.
- [ ] Miguel eligió el arte del Hero y lo aprobó ya en la página.
- [ ] Enviar el correo funciona con teclado y lector de pantalla, con sus errores, y el paso del teléfono se puede saltar.
- [ ] La letra crece sin saltos de 320 px a escritorio y al ampliar al 200 %, y la cabecera se lee sobre cualquier parte de la página.
- [ ] Ningún control conserva el aspecto del navegador, y todos funcionan con teclado y con el autocompletado del móvil.
- [ ] Cumple las métricas de páginas públicas de [`AGENTS.md`](../AGENTS.md#si-tocas-páginas-públicas-del-panel-o-del-sitio) con el arte y las animaciones activos.
