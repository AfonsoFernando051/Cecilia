import { describe, expect, it } from 'vitest';
import { fitInKey, suggestKeys } from './suggest-key';

// Melodia em Ré, de Lá 3 a Ré 5.
const SONG = { originalKey: 'D', melody: { lowest: 57, highest: 74 } };
const ALTO = { lowest: 53, highest: 71 };

describe('fitInKey', () => {
  it('says how far the melody goes past the voice in a key', () => {
    expect(fitInKey({ ...SONG, span: ALTO }, 'D')).toEqual({ lowest: 57, highest: 74, outside: 3 });
    expect(fitInKey({ ...SONG, span: ALTO }, 'B')).toEqual({ lowest: 54, highest: 71, outside: 0 });
  });

  it('sings in the octave that suits the voice, as men and women do', () => {
    const bass = { lowest: 41, highest: 62 };
    expect(fitInKey({ ...SONG, span: bass }, 'D')).toEqual({ lowest: 45, highest: 62, outside: 0 });
  });
});

describe('suggestKeys', () => {
  it('offers up to three keys that fit, from the closest to the key of today', () => {
    const suggestions = suggestKeys({ ...SONG, span: ALTO, currentKey: 'D' });

    expect(suggestions.map(({ key }) => key)).toEqual(['B', 'Bb']);
    expect(suggestions.every(({ outside }) => outside === 0)).toBe(true);
  });

  it('keeps the key of today first when it already fits', () => {
    const wide = { lowest: 50, highest: 78 };
    expect(suggestKeys({ ...SONG, span: wide, currentKey: 'D' })[0]).toMatchObject({
      key: 'D',
      outside: 0,
    });
    expect(suggestKeys({ ...SONG, span: wide, currentKey: 'D' })).toHaveLength(3);
  });

  it('measures the distance from the key of the event, not from the original', () => {
    const wide = { lowest: 45, highest: 80 };
    expect(suggestKeys({ ...SONG, span: wide, currentKey: 'G' })[0]?.key).toBe('G');
  });

  it('gives the least bad keys when none fits, and says by how much', () => {
    const narrow = { lowest: 55, highest: 67 };
    const suggestions = suggestKeys({ ...SONG, span: narrow, currentKey: 'D' });
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every(({ outside }) => outside === 5)).toBe(true);
  });

  it('shows where the guitar puts the capo to play open shapes', () => {
    const [b] = suggestKeys({ ...SONG, span: ALTO, currentKey: 'D' });
    expect(b).toMatchObject({ capo: 2, shape: 'A' });
  });

  it('keeps minor keys minor', () => {
    const suggestions = suggestKeys({
      originalKey: 'Am',
      melody: { lowest: 57, highest: 69 },
      span: { lowest: 50, highest: 66 },
      currentKey: 'Am',
    });
    expect(suggestions.every(({ key }) => key.endsWith('m'))).toBe(true);
  });

  it('suggests nothing for a key it does not know', () => {
    expect(suggestKeys({ ...SONG, span: ALTO, currentKey: 'H' })).toEqual([]);
  });
});
