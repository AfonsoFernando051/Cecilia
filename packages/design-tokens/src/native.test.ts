import { describe, expect, it } from 'vitest';
import { nativeTheme } from './native';
import { radius, spacing } from './scales';
import { themes } from './themes';

describe('nativeTheme', () => {
  it('combines the colors of the requested theme with the shared scales', () => {
    const theme = nativeTheme('dark');

    expect(theme.name).toBe('dark');
    expect(theme.colors).toEqual(themes.cecilia.dark);
    expect(theme.spacing).toBe(spacing);
    expect(theme.fontFamily.mono).toBe('JetBrains Mono');
    expect(theme.radius.xxl).toBe(16);
    expect(theme.radius).toBe(radius);
  });

  it('uses the colors of the chosen palette', () => {
    const theme = nativeTheme('light', 'teal');

    expect(theme.palette).toBe('teal');
    expect(theme.colors).toEqual(themes.teal.light);
  });

  it('exposes a minimum touch target of 44 points', () => {
    expect(nativeTheme('light').touchTarget).toBe(44);
  });
});
