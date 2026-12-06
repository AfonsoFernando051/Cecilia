import { describe, expect, it } from 'vitest';
import { isValidEmail, normalizeEmail, passwordProblem } from './credentials';

describe('normalizeEmail', () => {
  it('ignores case and surrounding spaces, so one address is one account', () => {
    expect(normalizeEmail('  Ana.Ribeiro@Exemplo.INVALID ')).toBe('ana.ribeiro@exemplo.invalid');
  });
});

describe('isValidEmail', () => {
  it('accepts an address with a local part and a domain', () => {
    expect(isValidEmail('ana@exemplo.invalid')).toBe(true);
  });

  it.each(['', 'ana', 'ana@', '@exemplo.invalid', 'ana @exemplo.invalid', 'a@b@c.invalid'])(
    'rejects %j',
    (value) => {
      expect(isValidEmail(value)).toBe(false);
    },
  );

  it('rejects an address longer than 254 characters', () => {
    expect(isValidEmail(`${'a'.repeat(245)}@b.invalid`)).toBe(false);
  });
});

describe('passwordProblem', () => {
  it('requires at least 8 characters', () => {
    expect(passwordProblem('1234567')).toBe('too-short');
    expect(passwordProblem('12345678')).toBeNull();
  });

  it('accepts at most 128 characters, to bound the cost of hashing', () => {
    expect(passwordProblem('a'.repeat(128))).toBeNull();
    expect(passwordProblem('a'.repeat(129))).toBe('too-long');
  });

  it('counts characters, not UTF-16 units', () => {
    expect(passwordProblem('🎵'.repeat(7))).toBe('too-short');
    expect(passwordProblem('🎵'.repeat(8))).toBeNull();
  });
});
