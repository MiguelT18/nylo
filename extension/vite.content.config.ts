import { defineConfig } from 'vite';

// El selector se pone en la página con `scripting.executeScript`, que no admite
// módulos: va aparte, en un solo archivo.
export default defineConfig({
  publicDir: false,
  build: {
    target: 'chrome123',
    emptyOutDir: false,
    rolldownOptions: {
      input: 'src/content/main.ts',
      output: { format: 'iife', entryFileNames: 'selector.js' },
    },
  },
});
