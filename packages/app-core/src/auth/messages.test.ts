import { ptBR } from '@missa/i18n';
import { ApiError } from '@missa/api-client';
import { demoUsers } from '@missa/api-client/mock';
import { describe, expect, it } from 'vitest';
import {
  demoAccountRole,
  describeGoogleLinkError,
  describeGoogleSignInError,
  describeInvitationError,
  describePasswordProblem,
  describeResetError,
  describeSignInError,
  describeSignUpError,
  findPasswordProblem,
} from './messages';
import { IdentityProviderError } from './identity-provider';

describe('access messages', () => {
  it('says only to check the connection, without mentioning downloads', () => {
    for (const describeFailure of [describeSignInError, describeSignUpError, describeResetError]) {
      expect(describeFailure(new ApiError('network'), ptBR)).toBe(
        'Verifique a internet e tente de novo.',
      );
    }
  });

  it('hides which credential was wrong', () => {
    expect(describeSignInError(new ApiError('unauthorized'), ptBR)).toBe(
      'E-mail ou senha inválidos.',
    );
    expect(describeSignInError(new ApiError('network'), ptBR)).toMatch(/internet/);
  });

  it('explains a duplicated account', () => {
    expect(describeSignUpError(new ApiError('conflict'), ptBR)).toBe(
      'Já existe uma conta com este e-mail.',
    );
    expect(describeSignUpError(new ApiError('validation'), ptBR)).toMatch(/campos/);
  });

  it.each(['conflict', 'not_found'] as const)('explains an unusable invitation (%s)', (kind) => {
    expect(describeInvitationError(new ApiError(kind), ptBR)).toMatch(/expirou, foi revogado/);
  });

  it('keeps other invitation failures generic', () => {
    expect(describeInvitationError(new ApiError('network'), ptBR)).toMatch(/internet/);
  });

  it('names the role of every demo account', () => {
    expect(demoUsers.map((user) => demoAccountRole(user.id, ptBR))).toEqual([
      'coordenação',
      'músico',
      'vocal e moderação',
    ]);
    expect(demoAccountRole('outro', ptBR)).toBe('');
  });
});

describe('password rules', () => {
  it('explains which limit was broken, and nothing for a valid password', () => {
    expect(describePasswordProblem('1234567', ptBR)).toBe('Use pelo menos 8 caracteres.');
    expect(describePasswordProblem('a'.repeat(129), ptBR)).toBe('Use no máximo 128 caracteres.');
    expect(describePasswordProblem('12345678', ptBR)).toBeNull();
  });
});

describe('a password typed twice', () => {
  it('points at the first field when the password itself breaks a limit', () => {
    expect(findPasswordProblem('123', '456', ptBR)).toEqual({
      password: 'Use pelo menos 8 caracteres.',
    });
  });

  it('points at the confirmation when it differs from a valid password', () => {
    expect(findPasswordProblem('12345678', '12345679', ptBR)).toEqual({
      confirmation: 'As senhas não são iguais.',
    });
  });

  it('finds nothing when both are the same valid password', () => {
    expect(findPasswordProblem('12345678', '12345678', ptBR)).toEqual({});
  });
});

describe('password reset', () => {
  it('tells apart a link that no longer works from other failures', () => {
    expect(describeResetError(new ApiError('validation', 'invalid_reset_token'), ptBR)).toBe(
      'Este link não é mais válido. Peça um novo em "Esqueci a senha".',
    );
    expect(describeResetError(new ApiError('network'), ptBR)).toMatch(/internet/);
  });
});

describe('Google sign-in', () => {
  const generic = 'Não foi possível continuar com Google. Tente de novo ou use e-mail e senha.';

  it.each([
    [
      new ApiError('conflict', 'email_in_use'),
      'Já existe uma conta com este e-mail. Entre com e-mail e senha e, no Perfil, vincule o Google para entrar também por ele. Se não lembrar a senha, use “Esqueci a senha”.',
    ],
    [
      new ApiError('unauthorized', 'invalid_google_credential'),
      'O Google não confirmou sua conta. Tente de novo.',
    ],
    [
      new ApiError('server', 'google_sign_in_unavailable'),
      'A entrada com Google está indisponível. Use e-mail e senha.',
    ],
    [new ApiError('network'), 'Verifique a internet e tente de novo.'],
    [
      new IdentityProviderError('play_services'),
      'Atualize ou ative o Google Play Services para continuar com Google.',
    ],
    [
      new IdentityProviderError('no_account'),
      'Adicione uma conta Google ao aparelho e tente de novo.',
    ],
    [new IdentityProviderError('failed'), generic],
    [new Error('RNGoogleSignin: DEVELOPER_ERROR'), generic],
  ])('explains %s in Portuguese', (error, message) => {
    expect(describeGoogleSignInError(error, ptBR)).toBe(message);
  });

  it('keeps the general explanation for other answers of the API', () => {
    expect(describeGoogleSignInError(new ApiError('rate_limited'), ptBR)).toBe(
      describeSignInError(new ApiError('rate_limited'), ptBR),
    );
  });
});

describe('linking Google', () => {
  it.each([
    [new ApiError('forbidden', 'invalid_password'), 'Senha incorreta.'],
    [
      new ApiError('conflict', 'google_already_linked'),
      'Esta conta Google já está vinculada a outra conta de Cecília. Use outra conta Google.',
    ],
    [
      new ApiError('conflict', 'google_already_in_account'),
      'Sua conta já tem uma conta Google vinculada.',
    ],
    [
      new ApiError('forbidden', 'invalid_google_credential'),
      'O Google não confirmou sua conta. Tente de novo.',
    ],
    [
      new ApiError('server', 'google_sign_in_unavailable'),
      'A entrada com Google está indisponível. Use e-mail e senha.',
    ],
    [new ApiError('rate_limited'), 'Muitas tentativas. Aguarde alguns minutos.'],
    [new ApiError('network'), 'Verifique a internet e tente de novo.'],
    [
      new IdentityProviderError('no_account'),
      'Adicione uma conta Google ao aparelho e tente de novo.',
    ],
    [
      new Error('algo inesperado'),
      'Não foi possível continuar com Google. Tente de novo ou use e-mail e senha.',
    ],
  ])('explains %s in Portuguese', (error, message) => {
    expect(describeGoogleLinkError(error, ptBR)).toBe(message);
  });
});
