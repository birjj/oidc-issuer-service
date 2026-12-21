import { defineConfig } from 'vitest/config';

// `npm test` runs the fast tests; `npm run test:e2e` runs the browser tests.
export default defineConfig({
  test: {
    include: process.env.E2E ? ['tests/e2e/**/*.test.ts'] : ['tests/*.test.ts'],
    testTimeout: 30_000,
  },
});
