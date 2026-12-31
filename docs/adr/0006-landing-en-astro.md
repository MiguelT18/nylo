# ADR 0006 — Landing pública en Astro

- **Estado:** Aceptada
- **Fecha:** 2026-12-31
- **Fuente:** Miguel (`DEC-024`); no está en el PDF. Complementa el [ADR 0001](0001-stack-tecnologico.md), que no cambia

## Contexto

La [landing de lista de espera](../14-landing-lista-de-espera.md) es pública y casi todo su contenido es fijo. Las reglas de páginas públicas de `AGENTS.md` piden el texto importante ya renderizado y métricas exigentes en móvil. El panel (`dashboard/`) es una SPA privada, con inicio de sesión, que entrega el texto con JavaScript.

## Decisión

- La landing vive en un workspace propio, `landing/`, hecho con **Astro** y TypeScript, con salida estática.
- React se usa solo en las partes que necesitan estado, como islas (`@astrojs/react`).
- `dashboard/` y `extension/` siguen en React + Vite.
- Los correos y teléfonos se guardan en una tabla nueva de Supabase con RLS y sin lectura pública.

## Alternativas consideradas

| Alternativa | Motivo de descarte |
|---|---|
| Dentro de `dashboard/` | Habría que adaptar la SPA para renderizar el texto y ambos se publicarían juntos |
| React + Vite aparte, con prerenderizado propio | Más configuración para lo que Astro ya trae |

## Consecuencias

- **Positivas:** HTML completo desde el primer momento, JavaScript solo donde hace falta y publicación independiente del panel.
- **Negativas / riesgos:** una herramienta más que mantener. `@astrojs/check` 0.9.12 admite TypeScript 5 y 6, y el repositorio usa la 7 (comprobado en npm el 2026-12-31).
- **Mitigaciones:** `T-011` resuelve cómo comprobar los tipos de los `.astro` sin bajar la versión de TypeScript del resto.
