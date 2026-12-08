import baseConfig from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  { ignores: ['.next/**', '.next-real/**', '.expo/**', 'dist/**', 'coverage/**', 'next-env.d.ts'] },
  ...baseConfig,
  uiTextsFromCatalog([
    'src/features/{account-deletion,appearance,auth,onboarding,profile,prototype-tools,session}/**/*.tsx',
    'src/features/{catalog,chord-editor,pdf-import}/**/*.tsx',
    'src/features/{events,liturgy,musician-mode,setlists}/**/*.tsx',
    'src/features/downloads/download-control.tsx',
    'src/features/{ministries,moderation}/**/*.tsx',
    'src/components/{chord-sheet,key-stepper,listen-links,mock-badge,page-header,states}.tsx',
    'src/components/ui/*.tsx',
  ]),
];
