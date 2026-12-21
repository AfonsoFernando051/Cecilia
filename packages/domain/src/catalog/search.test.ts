import { describe, expect, it } from 'vitest';
import { normalizeSearchText, searchMatch, sortBySearchMatch } from './search';

describe('normalizeSearchText', () => {
  it.each([
    ['Comunhão Serena', 'comunhao serena'],
    ['  ÁGUA viva ', 'agua viva'],
    ['Pão e Vinho — Coração', 'pao e vinho — coracao'],
  ])('compares %j without case, accents or surrounding spaces', (text, expected) => {
    expect(normalizeSearchText(text)).toBe(expected);
  });
});

describe('searchMatch', () => {
  it('ranks the whole word before a word that only starts with the term, and the start first', () => {
    expect(searchMatch('senhor, tende piedade', 'senhor')).toBe('word-at-start');
    expect(searchMatch('a bondade do senhor gba worship', 'senhor')).toBe('word');
    expect(searchMatch('senhora da berlinda', 'senhor')).toBe('prefix-at-start');
    expect(searchMatch('a bondade do senhor', 'sen')).toBe('prefix');
    expect(searchMatch('nossa senhora', 'senhor')).toBe('prefix');
    expect(searchMatch('monsenhor jonas abib', 'senhor')).toBe('inside');
    expect(searchMatch('luz da manha', 'senhor')).toBeNull();
  });

  it('finds everything with an empty term, as at the start', () => {
    expect(searchMatch('luz da manha', '')).toBe('word-at-start');
  });
});

describe('sortBySearchMatch', () => {
  it('puts what starts with the term first, then the words, then the pieces of words', () => {
    const titles = [
      'Monsenhor e o coro',
      'Senhora da Berlinda',
      'A bondade do Senhor',
      'Senhor, tende piedade',
      'Abba',
    ];

    expect(sortBySearchMatch(titles, (title) => title, 'senhor')).toEqual([
      'Senhor, tende piedade',
      'A bondade do Senhor',
      'Senhora da Berlinda',
      'Monsenhor e o coro',
    ]);
  });
});
