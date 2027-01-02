# session — Sesión y cuenta

Lo que la extensión y el panel comparten del acceso con enlace mágico y con Google (T-004 y T-007.1): envío del enlace, espera para reenviar, canje del código, recuperación de la sesión y lectura de la cuenta.

- Cada aplicación pasa su almacén y la página a la que vuelve el enlace: `createAuth(storage, '/auth.html')`.
- Los errores son claves de los diccionarios de cada aplicación; aquí no hay textos.
- No crea el cliente de Supabase ni conoce sus claves.
- Lo prueban `extension/tests/auth.test.ts` y `dashboard/tests/auth.test.ts`.
