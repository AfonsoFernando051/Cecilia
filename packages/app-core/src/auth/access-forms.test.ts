import { ptBR as t } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { findRecoveryProblem, findSignInProblems, findSignUpProblems } from './access-forms';

const filled = {
  name: 'Pessoa de Teste',
  email: 'pessoa@exemplo.invalid',
  password: 'senha-bem-longa',
  confirmation: 'senha-bem-longa',
};

describe('findSignInProblems', () => {
  it('points at each missing field', () => {
    expect(findSignInProblems({ email: '', password: '' }, t)).toEqual({
      email: 'Informe o e-mail.',
      password: 'Informe a senha.',
    });
  });

  it('takes an address made only of spaces as missing', () => {
    expect(findSignInProblems({ email: '   ', password: 'x' }, t)).toEqual({
      email: 'Informe o e-mail.',
    });
  });

  it('leaves anything typed for the server, which answers with the generic refusal', () => {
    expect(findSignInProblems({ email: 'sem-arroba', password: 'x' }, t)).toEqual({});
  });
});

describe('findSignUpProblems', () => {
  it('says every required field is missing, without the password length rule', () => {
    expect(findSignUpProblems({ name: '', email: '', password: '', confirmation: '' }, t)).toEqual({
      name: 'Informe seu nome.',
      email: 'Informe o e-mail.',
      password: 'Informe a senha.',
      confirmation: 'Repita a senha.',
    });
  });

  it('accepts a filled form', () => {
    expect(findSignUpProblems(filled, t)).toEqual({});
  });

  it('takes a name made only of spaces as missing', () => {
    expect(findSignUpProblems({ ...filled, name: '  ' }, t)).toEqual({
      name: 'Informe seu nome.',
    });
  });

  it('checks the length of a typed password', () => {
    expect(findSignUpProblems({ ...filled, password: '123', confirmation: '123' }, t)).toEqual({
      password: 'Use pelo menos 8 caracteres.',
    });
  });

  it('asks to repeat the password when the confirmation is empty', () => {
    expect(findSignUpProblems({ ...filled, confirmation: '' }, t)).toEqual({
      confirmation: 'Repita a senha.',
    });
  });

  it('says the passwords differ once both are typed', () => {
    expect(findSignUpProblems({ ...filled, confirmation: 'senha-bem-lonha' }, t)).toEqual({
      confirmation: 'As senhas não são iguais.',
    });
  });
});

describe('findRecoveryProblem', () => {
  it('asks for the address when it is missing', () => {
    expect(findRecoveryProblem('', t)).toBe('Informe o e-mail.');
    expect(findRecoveryProblem('  ', t)).toBe('Informe o e-mail.');
  });

  it('explains an address without the shape of an e-mail', () => {
    expect(findRecoveryProblem('pessoa.exemplo.invalid', t)).toBe(
      'Confira o e-mail: use o formato nome@exemplo.com.',
    );
    expect(findRecoveryProblem('pessoa @exemplo.invalid', t)).toBe(
      'Confira o e-mail: use o formato nome@exemplo.com.',
    );
  });

  it('accepts an address with spaces around it', () => {
    expect(findRecoveryProblem(' pessoa@exemplo.invalid ', t)).toBeNull();
  });
});
