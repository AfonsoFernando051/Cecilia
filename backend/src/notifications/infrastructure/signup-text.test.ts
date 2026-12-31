import { interfaceMessages } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { signupText } from './signup-text';

const text = (...names: string[]) => signupText({ kind: 'signup', names }, interfaceMessages);

describe('signupText (BR85)', () => {
  it('names one new account', () => {
    expect(text('Maria S.')).toEqual({
      title: 'Conta nova no Cecília',
      body: 'Maria S. acabou de entrar.',
    });
  });

  it('groups the others', () => {
    expect(text('Maria S.', 'João').body).toBe('Maria S. e mais 1 pessoa acabaram de entrar.');
    expect(text('Maria S.', 'João', 'Ana')).toEqual({
      title: '3 contas novas no Cecília',
      body: 'Maria S. e mais 2 pessoas acabaram de entrar.',
    });
  });

  it('has a word for a name without letters', () => {
    expect(text('').body).toBe('Alguém acabou de entrar.');
  });
});
