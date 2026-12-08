import baseConfig from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  // android/ e ios/ são gerados pelo build local e ficam fora do git.
  { ignores: ['.expo/**', 'android/**', 'ios/**', 'dist/**', '**/*.cjs', 'coverage/**'] },
  ...baseConfig,
  uiTextsFromCatalog([
    'src/features/{auth,onboarding,profile}/**/*.tsx',
    'src/features/{chord-editor,pdf-import,songs}/**/*.tsx',
    'src/features/{events,musician,setlists}/**/*.tsx',
    'src/features/calendar/liturgical-day.tsx',
    'src/features/downloads/download-control.tsx',
    'src/features/{ministry,moderation}/**/*.tsx',
    'src/ui/{date-field,time-field,themed-switch}.tsx',
    'src/ui/{badge,bottom-sheet,button,chord-sheet,confirm-dialog,field-button,key-stepper}.tsx',
    'src/ui/{listen-links,option-sheet,panel,screen,select-field,states,switch-row,text,text-field}.tsx',
  ]),
  {
    // As fábricas de `jest.mock` só podem usar `require`.
    files: ['src/test/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];
