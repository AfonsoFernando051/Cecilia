import baseConfig from '@missa/eslint-config/base';

export default [
  { ignores: ['.next/**', '.next-real/**', '.expo/**', 'dist/**', 'coverage/**', 'next-env.d.ts'] },
  ...baseConfig,
];
