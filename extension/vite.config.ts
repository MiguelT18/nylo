import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Las variables viven en el .env de la raíz, como en el resto del repositorio.
  envDir: '..',
  build: {
    target: 'chrome123',
    rolldownOptions: { input: ['index.html', 'auth.html'] },
  },
  server: {
    host: 'localhost',
    port: 5181,
    strictPort: true,
  },
  preview: {
    port: 5181,
    strictPort: true,
  },
});
