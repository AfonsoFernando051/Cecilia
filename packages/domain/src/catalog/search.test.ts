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
  it('ranks the text that starts with the term, then a word that starts with it, then the rest', () => {
    expect(searchMatch('senhor, tende piedade', 'senhor')).toBe('start');
    expect(searchMatch('a bondade do senhor gba worship', 'senhor')).toBe('word');
    expect(searchMatch('a bondade do senhor', 'sen')).toBe('word');
    expect(searchMatch('monsenhor jonas abib', 'senhor')).toBe('inside');
    expect(searchMatch('luz da manha', 'senhor')).toBeNull();
  });

  it('finds everything with an empty term, as at the start', () => {
    expect(searchMatch('luz da manha', '')).toBe('start');
  });
});

describe('sortBySearchMatch', () => {
  it('puts what starts with the term first, then the words, then the pieces of words', () => {
    const titles = ['Monsenhor e o coro', 'A bondade do Senhor', 'Senhor, tende piedade', 'Abba'];

    expect(sortBySearchMatch(titles, (title) => title, 'senhor')).toEqual([
      'Senhor, tende piedade',
      'A bondade do Senhor',
      'Monsenhor e o coro',
    ]);
  });
});
