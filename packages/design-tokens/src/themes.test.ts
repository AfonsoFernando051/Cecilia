import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { brand, themes, type ColorToken, type ThemeName } from './themes';

const WCAG_AA_TEXT = 4.5;
const WCAG_NON_TEXT = 3;

const textPairs: ReadonlyArray<[ColorToken, ColorToken]> = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceMuted'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceMuted'],
  ['primaryForeground', 'primary'],
  ['accentText', 'background'],
  ['accentText', 'surface'],
  ['chord', 'background'],
  ['chord', 'surface'],
  ['danger', 'surface'],
  ['success', 'surface'],
  ['warning', 'surface'],
  ['dangerForeground', 'dangerSolid'],
];

const nonTextPairs: ReadonlyArray<[ColorToken, ColorToken]> = [
  ['focus', 'background'],
  ['focus', 'surface'],
  ['borderStrong', 'surface'],
  ['primary', 'background'],
];

const themeNames = Object.keys(themes) as ThemeName[];

describe('themes', () => {
  it('keeps the documented brand colors', () => {
    expect(brand).toMatchObject({
      navy: '#14243D',
      navyDark: '#0B1628',
      gold: '#C9A45C',
    });
  });

  it('uses the documented light palette', () => {
    expect(themes.light).toMatchObject({
      primary: '#14243D',
      accent: '#C9A45C',
      background: '#F7F8FA',
      surface: '#FFFFFF',
      text: '#172438',
      textMuted: '#596579',
    });
  });

  it('uses the documented dark surface', () => {
    expect(themes.dark.surface).toBe('#17263D');
  });

  describe.each(themeNames)('%s theme', (name) => {
    it.each(textPairs)('%s on %s meets WCAG AA for text', (foreground, background) => {
      expect(
        contrastRatio(themes[name][foreground], themes[name][background]),
      ).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    });

    it.each(nonTextPairs)('%s on %s meets 3:1 for UI components', (foreground, background) => {
      expect(
        contrastRatio(themes[name][foreground], themes[name][background]),
      ).toBeGreaterThanOrEqual(WCAG_NON_TEXT);
    });
  });
});
