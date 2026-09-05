import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node', // pure-logic modules only — no DOM/WebGL. See TEST-2 for the browser tier.
    include: ['tests/unit/**/*.test.js'],
  },
});
