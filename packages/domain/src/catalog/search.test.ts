import { describe, expect, it } from 'vitest';
import { normalizeSearchText } from './search';

describe('normalizeSearchText', () => {
  it.each([
    ['Comunhão Serena', 'comunhao serena'],
    ['  ÁGUA viva ', 'agua viva'],
    ['Pão e Vinho — Coração', 'pao e vinho — coracao'],
  ])('compares %j without case, accents or surrounding spaces', (text, expected) => {
    expect(normalizeSearchText(text)).toBe(expected);
  });
});
