import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import {
  defaultPaletteName,
  isPaletteName,
  paletteNames,
  themes,
  type ColorToken,
  type ThemeName,
} from './themes';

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
  ['destructive', 'secondary'],
  ['destructiveForeground', 'destructive'],
  ['primaryForeground', 'primaryHover'],
  ['destructiveForeground', 'destructiveHover'],
  ['primary', 'accent'],
  ['success', 'card'],
  ['warning', 'card'],
];

const nonTextPairs: ReadonlyArray<[ColorToken, ColorToken]> = [
  ['ring', 'background'],
  ['ring', 'card'],
  ['input', 'card'],
  ['primary', 'background'],
];

const themeNames: ReadonlyArray<ThemeName> = ['light', 'dark'];
const combinations = paletteNames.flatMap((palette) =>
  themeNames.map((theme) => [palette, theme] as const),
);

describe('palette choices', () => {
  it('offers the Cecília identity first, then the accent palettes and the previous one', () => {
    expect(paletteNames).toEqual(['cecilia', 'orange', 'green', 'teal', 'classic']);
  });

  it('starts with the Cecília identity, the colors of the app icon', () => {
    expect(defaultPaletteName).toBe('cecilia');
  });

  it('recognizes only known palette names, so a stored value can be trusted', () => {
    expect(isPaletteName('teal')).toBe(true);
    expect(isPaletteName('purple')).toBe(false);
    expect(isPaletteName('toString')).toBe(false);
    expect(isPaletteName(null)).toBe(false);
  });
});

describe('themes', () => {
  it.each([
    ['orange', '#C2410C', '#C2410C', '#FF8A4C', '#FF9B5E'],
    ['green', '#157347', '#157347', '#4ACB8B', '#5BD69A'],
    ['teal', '#0B6E8A', '#0B6E8A', '#4FC3E0', '#62CDE6'],
  ] as const)(
    'uses the %s accent of the design in both modes',
    (name, lightPrimary, lightChord, darkPrimary, darkChord) => {
      expect(themes[name].light).toMatchObject({
        background: '#FFFFFF',
        foreground: '#1A1A1A',
        primary: lightPrimary,
        chord: lightChord,
        logoBackground: lightPrimary,
        logoMark: '#FFFFFF',
      });
      expect(themes[name].dark).toMatchObject({
        background: '#161718',
        foreground: '#EDEDED',
        primary: darkPrimary,
        chord: darkChord,
        logoBackground: lightPrimary,
        logoMark: '#FFFFFF',
      });
    },
  );

  it('takes the navy and gold of the app icon for the Cecília palette', () => {
    expect(themes.cecilia.light).toMatchObject({
      background: '#F8F5EE',
      foreground: '#13213E',
      primary: '#1F3A68',
      logoBackground: '#13213E',
      logoMark: '#E9B748',
    });
    expect(themes.cecilia.dark).toMatchObject({
      background: '#101B33',
      foreground: '#F4EFE3',
      primary: '#E9B748',
      gold: '#E9B748',
      logoBackground: '#13213E',
      logoMark: '#E9B748',
    });
  });

  it('keeps the previous identity as the classic palette', () => {
    expect(themes.classic.light).toMatchObject({
      background: '#F7F7F2',
      primary: '#243B32',
      gold: '#C9A66B',
      chord: '#85662B',
      logoBackground: '#243B32',
      logoMark: '#C9A66B',
    });
    expect(themes.classic.dark).toMatchObject({
      background: '#19221E',
      primary: '#A8C8B4',
      chord: '#C9A66B',
      logoBackground: '#243B32',
      logoMark: '#C9A66B',
    });
  });

  describe.each(combinations)('%s palette in %s mode', (palette, theme) => {
    const colors = () => themes[palette][theme];

    it.each(textPairs)('%s on %s meets WCAG AA for text', (foreground, background) => {
      expect(contrastRatio(colors()[foreground], colors()[background])).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT,
      );
    });

    it.each([
      ['primaryForeground', 'primary', 'primaryHover'],
      ['destructiveForeground', 'destructive', 'destructiveHover'],
    ] as const)('hovering never makes %s harder to read on %s', (text, resting, hovered) => {
      expect(colors()[hovered]).not.toBe(colors()[resting]);
      expect(contrastRatio(colors()[text], colors()[hovered])).toBeGreaterThan(
        contrastRatio(colors()[text], colors()[resting]),
      );
    });

    it.each(nonTextPairs)('%s on %s meets 3:1 for UI components', (foreground, background) => {
      expect(contrastRatio(colors()[foreground], colors()[background])).toBeGreaterThanOrEqual(
        WCAG_NON_TEXT,
      );
    });
  });

  it.each(paletteNames)('records why the %s detail color is never light-theme text', (name) => {
    const { gold, background } = themes[name].light;
    expect(contrastRatio(gold, background)).toBeLessThan(WCAG_AA_TEXT);
  });

  it.each(paletteNames)('keeps the liturgical marks of the %s palette per mode', (name) => {
    expect(themes[name].light.liturgicalViolet).toBe('#6B4FA0');
    expect(themes[name].dark.liturgicalViolet).toBe('#B59BE0');
  });
});
