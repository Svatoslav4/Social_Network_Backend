import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    env: {
      REDIS_URL: 'redis://127.0.0.1:6379/15',
      JWT_ACCESS_SECRET: 'e2e-test-secret',
    },
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/setup/mongo.global.ts'],
    setupFiles: ['./test/setup/env.ts'],
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
