import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    env: { MONGODB_URI: 'mongodb://127.0.0.1:27017/social_network_test' },
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
