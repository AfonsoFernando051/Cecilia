/**
 * Integração do app com o backend de verdade: as telas e rotas reais, os adaptadores de modo
 * real e a API com PostgreSQL. Só o que é do aparelho é simulado. Exige TEST_DATABASE_URL.
 */
const unit = require('./jest.config.cjs');

module.exports = {
  // As telas e os adaptadores como no Android.
  preset: 'jest-expo/android',
  transformIgnorePatterns: unit.transformIgnorePatterns,
  moduleNameMapper: unit.moduleNameMapper,
  testEnvironment: '<rootDir>/integration/environment.cjs',
  testMatch: ['<rootDir>/integration/**/*.integration.test.tsx'],
  globalSetup: '<rootDir>/integration/start-api.cjs',
  globalTeardown: '<rootDir>/integration/stop-api.cjs',
  setupFilesAfterEnv: ['<rootDir>/integration/setup.ts'],
  testTimeout: 60000,
  // Um servidor só para todos os arquivos, e o limite de tentativas dele é compartilhado.
  maxWorkers: 1,
  // O app montado deixa recursos do ambiente React Native abertos depois do último teste; o
  // servidor já foi encerrado pelo globalTeardown quando o processo é finalizado.
  forceExit: true,
};
