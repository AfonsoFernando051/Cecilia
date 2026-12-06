import { ApiError } from '@missa/api-client';
import { demoUsers } from '@missa/api-client/mock';
import { describe, expect, it } from 'vitest';
import {
  demoAccountRole,
  describeInvitationError,
  describePasswordProblem,
  describeResetError,
  describeSignInError,
  describeSignUpError,
} from './messages';

describe('access messages', () => {
  it('says only to check the connection, without mentioning downloads', () => {
    for (const describeFailure of [describeSignInError, describeSignUpError, describeResetError]) {
      expect(describeFailure(new ApiError('network'))).toBe(
        'Verifique a internet e tente de novo.',
      );
    }
  });

  it('hides which credential was wrong', () => {
    expect(describeSignInError(new ApiError('unauthorized'))).toBe('E-mail ou senha inválidos.');
    expect(describeSignInError(new ApiError('network'))).toMatch(/internet/);
  });

  it('explains a duplicated account', () => {
    expect(describeSignUpError(new ApiError('conflict'))).toBe(
      'Já existe uma conta com este e-mail.',
    );
    expect(describeSignUpError(new ApiError('validation'))).toMatch(/campos/);
  });

  it.each(['conflict', 'not_found'] as const)('explains an unusable invitation (%s)', (kind) => {
    expect(describeInvitationError(new ApiError(kind))).toMatch(/expirou, foi revogado/);
  });

  it('keeps other invitation failures generic', () => {
    expect(describeInvitationError(new ApiError('network'))).toMatch(/internet/);
  });

  it('names the role of every demo account', () => {
    expect(demoUsers.map((user) => demoAccountRole(user.id))).toEqual([
      'coordenação',
      'músico',
      'vocal e moderação',
    ]);
    expect(demoAccountRole('outro')).toBe('');
  });
});

describe('password rules', () => {
  it('explains which limit was broken, and nothing for a valid password', () => {
    expect(describePasswordProblem('1234567')).toBe('Use pelo menos 8 caracteres.');
    expect(describePasswordProblem('a'.repeat(129))).toBe('Use no máximo 128 caracteres.');
    expect(describePasswordProblem('12345678')).toBeNull();
  });
});

describe('password reset', () => {
  it('tells apart a link that no longer works from other failures', () => {
    expect(describeResetError(new ApiError('validation', 'invalid_reset_token'))).toBe(
      'Este link não é mais válido. Peça um novo em "Esqueci a senha".',
    );
    expect(describeResetError(new ApiError('network'))).toMatch(/internet/);
  });
});
