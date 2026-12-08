import baseConfig from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  { ignores: ['.next/**', '.next-real/**', '.expo/**', 'dist/**', 'coverage/**', 'next-env.d.ts'] },
  ...baseConfig,
  uiTextsFromCatalog([
    'src/features/{account-deletion,appearance,auth,onboarding,profile,prototype-tools,session}/**/*.tsx',
    'src/components/{mock-badge,states}.tsx',
  ]),
];
