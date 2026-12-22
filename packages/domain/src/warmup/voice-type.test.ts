import { describe, expect, it } from 'vitest';
import { voiceTypesOf } from './voice-type';

describe('voiceTypesOf', () => {
  it.each([
    ['bass', 40, 64],
    ['baritone', 45, 69],
    ['tenor', 48, 72],
    ['contralto', 53, 77],
    ['mezzo-soprano', 57, 81],
    ['soprano', 60, 84],
  ] as const)('recognizes the typical range of a %s', (type, lowest, highest) => {
    expect(voiceTypesOf({ lowest, highest })).toEqual([type]);
  });

  it('goes by the middle of the voice: a comfortable span is narrower than the typical one', () => {
    expect(voiceTypesOf({ lowest: 48, highest: 65 })).toEqual(['baritone']);
    expect(voiceTypesOf({ lowest: 57, highest: 74 })).toEqual(['contralto']);
  });

  it('names both types, the lower first, when the voice is halfway between them', () => {
    expect(voiceTypesOf({ lowest: 50, highest: 67 })).toEqual(['baritone', 'tenor']);
    expect(voiceTypesOf({ lowest: 58, highest: 76 })).toEqual(['contralto', 'mezzo-soprano']);
  });

  it('keeps to the outermost types beyond them', () => {
    expect(voiceTypesOf({ lowest: 36, highest: 50 })).toEqual(['bass']);
    expect(voiceTypesOf({ lowest: 70, highest: 88 })).toEqual(['soprano']);
  });
});
