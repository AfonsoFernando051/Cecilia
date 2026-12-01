import { ApiError } from '@missa/api-client';
import { demoUsers } from '@missa/api-client/mock';
import { describe, expect, it } from 'vitest';
import {
  demoAccountRole,
  describeInvitationError,
  describeSignInError,
  describeSignUpError,
} from './messages';

describe('access messages', () => {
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
