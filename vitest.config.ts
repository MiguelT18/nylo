import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{extension,dashboard,landing,packages/shared,scripts,supabase}/tests/**/*.test.{ts,tsx}'],
  },
});
