import baseConfig from '@missa/eslint-config/base';

export default [
  { ignores: ['.expo/**', 'dist/**', '**/*.cjs', 'coverage/**'] },
  ...baseConfig,
  {
    // As fábricas de `jest.mock` só podem usar `require`.
    files: ['src/test/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];
