import baseConfig from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  // android/ e ios/ são gerados pelo build local e ficam fora do git.
  { ignores: ['.expo/**', 'android/**', 'ios/**', 'dist/**', '**/*.cjs', 'coverage/**'] },
  ...baseConfig,
  // Os erros de configuração são para quem monta o build.
  uiTextsFromCatalog(['src/**/*.{ts,tsx}'], ['src/providers/api-url.ts', 'src/test/**']),
  {
    // As fábricas de `jest.mock` só podem usar `require`.
    files: ['src/test/**', 'integration/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];
