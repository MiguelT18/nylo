import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{extension,dashboard,packages/shared,scripts}/tests/**/*.test.{ts,tsx}'],
  },
});
