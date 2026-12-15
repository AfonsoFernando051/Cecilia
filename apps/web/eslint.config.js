import baseConfig from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  {
    ignores: [
      '.next/**',
      '.next-real/**',
      '.next-e2e/**',
      '.expo/**',
      'dist/**',
      'coverage/**',
      'next-env.d.ts',
    ],
  },
  ...baseConfig,
  // A prévia do sistema de design é ferramenta de quem desenvolve.
  uiTextsFromCatalog(['src/**/*.{ts,tsx}'], ['src/app/design-system/**', 'src/test/**']),
];
