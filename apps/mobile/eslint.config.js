import baseConfig from '@missa/eslint-config/base';

export default [
  // android/ e ios/ são gerados pelo build local e ficam fora do git.
  { ignores: ['.expo/**', 'android/**', 'ios/**', 'dist/**', '**/*.cjs', 'coverage/**'] },
  ...baseConfig,
  {
    // As fábricas de `jest.mock` só podem usar `require`.
    files: ['src/test/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
];
