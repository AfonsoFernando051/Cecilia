import { describe, expect, it } from 'vitest';
import { abbreviatedName, signupDigestDay } from './signup-notices';

describe('abbreviatedName (BR85)', () => {
  it.each([
    ['Maria da Silva', 'Maria S.'],
    ['  maria   souza ', 'maria S.'],
    ['Ana', 'Ana'],
    ['João Ávila', 'João Á.'],
  ])('shows %s as "%s"', (name, short) => {
    expect(abbreviatedName(name)).toBe(short);
  });

  it('cuts a long first name', () => {
    expect(abbreviatedName('Abcdefghijklmnopqrstuvwxyz Silva')).toBe('Abcdefghijklmnopqrst… S.');
  });

  it('never lets a name become a link, and is empty without a letter', () => {
    expect(abbreviatedName('https://bit.ly/x clique')).toBe('httpsbitlyx C.');
    expect(abbreviatedName('123 ...')).toBe('');
  });
});

describe('signupDigestDay (BR85)', () => {
  it('covers the previous day in São Paulo from 8 in the morning on', () => {
    expect(signupDigestDay(new Date('2026-12-30T11:00:00.000Z'))).toBe('2026-12-29');
    expect(signupDigestDay(new Date('2026-12-31T02:59:00.000Z'))).toBe('2026-12-29');
  });

  it('waits before 8 in the morning, midnight included', () => {
    expect(signupDigestDay(new Date('2026-12-30T10:59:00.000Z'))).toBeNull();
    expect(signupDigestDay(new Date('2026-12-30T03:00:00.000Z'))).toBeNull();
  });
});
