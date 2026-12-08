import baseConfig from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  // android/ e ios/ são gerados pelo build local e ficam fora do git.
  { ignores: ['.expo/**', 'android/**', 'ios/**', 'dist/**', '**/*.cjs', 'coverage/**'] },
  ...baseConfig,
  uiTextsFromCatalog([
    'src/features/{auth,onboarding,profile}/**/*.tsx',
    'src/ui/{confirm-dialog,screen,states}.tsx',
  ]),
  {
    // As fábricas de `jest.mock` só podem usar `require`.
    files: ['src/test/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];
