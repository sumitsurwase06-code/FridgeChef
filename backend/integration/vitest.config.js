import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['integration/*.integration.js'],
    hookTimeout: 40000,
    testTimeout: 20000,
  },
});
