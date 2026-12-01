import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { brand, themes, type ColorToken, type ThemeName } from './themes';

const WCAG_AA_TEXT = 4.5;
const WCAG_NON_TEXT = 3;

const textPairs: ReadonlyArray<[ColorToken, ColorToken]> = [
  ['foreground', 'background'],
  ['foreground', 'card'],
  ['foreground', 'muted'],
  ['mutedForeground', 'background'],
  ['mutedForeground', 'card'],
  ['mutedForeground', 'muted'],
  ['primaryForeground', 'primary'],
  ['primary', 'background'],
  ['primary', 'card'],
  ['secondaryForeground', 'secondary'],
  ['accentForeground', 'accent'],
  ['chord', 'background'],
  ['chord', 'card'],
  ['rubric', 'background'],
  ['rubric', 'card'],
  ['keyChangedForeground', 'keyChanged'],
  ['keyChangedForeground', 'muted'],
  ['destructive', 'card'],
  ['destructive', 'background'],
  ['destructiveForeground', 'destructive'],
  ['success', 'card'],
  ['warning', 'card'],
];

const nonTextPairs: ReadonlyArray<[ColorToken, ColorToken]> = [
  ['ring', 'background'],
  ['ring', 'card'],
  ['input', 'card'],
  ['primary', 'background'],
];

const themeNames = Object.keys(themes) as ThemeName[];

describe('themes', () => {
  it('keeps the brand colors fixed across themes', () => {
    expect(brand).toEqual({ primary: '#243B32', gold: '#C9A66B' });
  });

  it('uses the light palette of the design handoff', () => {
    expect(themes.light).toMatchObject({
      background: '#F7F7F2',
      foreground: '#19221E',
      card: '#FFFFFF',
      primary: '#243B32',
      secondary: '#E4ECE6',
      muted: '#EEEFE7',
      mutedForeground: '#5B6660',
      destructive: '#B42318',
      border: '#E2E3D9',
      input: '#838D86',
      ring: '#527461',
      gold: '#C9A66B',
      chord: '#85662B',
      rubric: '#527461',
      keyChanged: '#F4EDE0',
      keyChangedForeground: '#6F5421',
    });
  });

  it('uses the dark palette of the design handoff', () => {
    expect(themes.dark).toMatchObject({
      background: '#19221E',
      foreground: '#EEF0EA',
      card: '#212C27',
      primary: '#A8C8B4',
      primaryForeground: '#13201A',
      mutedForeground: '#A3ADA6',
      destructive: '#F2836F',
      input: '#6E7D74',
      chord: '#C9A66B',
      rubric: '#8FB09C',
      keyChanged: '#3A3324',
      keyChangedForeground: '#D9BC85',
    });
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

  it('records why gold is never light-theme text', () => {
    expect(contrastRatio(themes.light.gold, themes.light.background)).toBeLessThan(WCAG_AA_TEXT);
  });

  it('defines the liturgical marks in both themes', () => {
    expect(themes.light.liturgicalViolet).toBe('#6B4FA0');
    expect(themes.dark.liturgicalViolet).toBe('#B59BE0');
  });
});
