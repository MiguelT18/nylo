import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{extension,dashboard,packages/shared,scripts,supabase}/tests/**/*.test.{ts,tsx}'],
  },
});
