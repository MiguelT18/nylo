import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

// Las variables viven en el .env de la raíz, como en el resto del repositorio.
const env = loadEnv('production', '..', 'PUBLIC_');

export default defineConfig({
  // Sin dominio definitivo no hay canonical ni Open Graph absolutos.
  site: env.PUBLIC_SITE_URL || undefined,
  integrations: [react()],
  server: { port: 5182 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  vite: { envDir: '..' },
});
