import { describe, expect, it } from 'vitest';
import { fontFamily, musicianFontSizes, radius } from './scales';

describe('scales of the design handoff', () => {
  it('uses Inter for the interface and JetBrains Mono for chord sheets', () => {
    expect(fontFamily).toEqual({ sans: 'Inter', mono: 'JetBrains Mono' });
  });

  it('rounds buttons and fields to 10 px and panels to 16 px', () => {
    expect(radius).toMatchObject({ sm: 6, md: 8, lg: 10, xl: 14, xxl: 16 });
  });

  it('adjusts the musician mode text from 14 to 32 px', () => {
    expect(musicianFontSizes.at(0)).toBe(14);
    expect(musicianFontSizes.at(-1)).toBe(32);
    expect(musicianFontSizes).toContain(18);
  });
});
