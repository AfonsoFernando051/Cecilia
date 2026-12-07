/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Com pnpm os pacotes ficam em node_modules/.pnpm/<id>/node_modules/<nome>.
  transformIgnorePatterns: [
    'node_modules/(?!\\.pnpm)(?!((jest-)?react-native|@react-native|expo|expo-.*|@expo|@expo-google-fonts|lucide-react-native|react-native-svg|test-renderer|standard-navigation)(/|$|-))',
  ],
  // O build ESM (.mjs) do lucide não é carregado pelo Jest; os testes usam o CommonJS.
  moduleNameMapper: {
    '^lucide-react-native$': require.resolve('lucide-react-native'),
  },
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  testTimeout: 20000,
  coverageThreshold: { global: { lines: 80, branches: 80, functions: 80, statements: 80 } },
  collectCoverageFrom: [
    'src/features/**/*.{ts,tsx}',
    'src/ui/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
  ],
};
