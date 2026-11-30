import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * Regras comuns a todos os pacotes e apps.
 * Reforçam ENGINEERING_STANDARDS.md: sem `any`, imports de tipo explícitos,
 * sem imports internos de outros pacotes.
 */
export const baseConfig = tseslint.config(js.configs.recommended, ...tseslint.configs.strict, {
  rules: {
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/consistent-type-imports': 'error',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['@missa/*/src', '@missa/*/src/*'],
            message: 'Importe apenas a API pública do pacote.',
          },
        ],
      },
    ],
    eqeqeq: ['error', 'always'],
    'no-console': ['error', { allow: ['warn', 'error'] }],
  },
});

export default baseConfig;
