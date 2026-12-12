import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Os testes de sinal analisam segundos de áudio sintético; runners de 2 núcleos com cobertura passam de 5 s.
    testTimeout: 60_000,
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts', 'src/test/**'],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
