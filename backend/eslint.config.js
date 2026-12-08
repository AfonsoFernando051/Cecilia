import { baseConfig } from '@missa/eslint-config/base';
import { uiTextsFromCatalog } from '@missa/eslint-config/ui-texts';

export default [
  { ignores: ['dist/**'] },
  ...baseConfig,
  // O que o servidor escreve para as pessoas também vem do catálogo (ADR-027).
  uiTextsFromCatalog(['src/**/*.ts'], ['src/**/fakes.ts']),
  { rules: { '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }] } },
];
