import { baseConfig } from '@missa/eslint-config/base';

export default [
  { ignores: ['dist/**'] },
  ...baseConfig,
  { rules: { '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }] } },
];
