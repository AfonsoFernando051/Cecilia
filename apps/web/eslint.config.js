import baseConfig from '@missa/eslint-config/base';

export default [
  { ignores: ['.next/**', '.expo/**', 'dist/**', 'coverage/**', 'next-env.d.ts'] },
  ...baseConfig,
];
