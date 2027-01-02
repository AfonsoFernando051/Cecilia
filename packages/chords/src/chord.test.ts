import { describe, expect, it } from 'vitest';
import { formatChord, parseChord, transposeChord } from './chord';
import type { Spelling } from './note';

describe('parseChord', () => {
  it.each([
    ['C', { root: 0, suffix: '', bass: null }],
    ['C/G', { root: 0, suffix: '', bass: 7 }],
    ['F#m7', { root: 6, suffix: 'm7', bass: null }],
    ['Bb9', { root: 10, suffix: '9', bass: null }],
    ['G7M', { root: 7, suffix: '7M', bass: null }],
    ['D/F#', { root: 2, suffix: '', bass: 6 }],
    ['Am7(b5)', { root: 9, suffix: 'm7(b5)', bass: null }],
    ['C6/9', { root: 0, suffix: '6/9', bass: null }],
    ['E°', { root: 4, suffix: '°', bass: null }],
    ['Gsus4', { root: 7, suffix: 'sus4', bass: null }],
    ['A4(9)', { root: 9, suffix: '4(9)', bass: null }],
    ['Bbmaj7', { root: 10, suffix: 'maj7', bass: null }],
    ['Ebm(maj7)/Bb', { root: 3, suffix: 'm(maj7)', bass: 10 }],
    ['C7(#11)', { root: 0, suffix: '7(#11)', bass: null }],
    ['C7(9/#11)', { root: 0, suffix: '7(9/#11)', bass: null }],
    ['E7(4/b9)', { root: 4, suffix: '7(4/b9)', bass: null }],
    ['G7(5+/9+)', { root: 7, suffix: '7(5+/9+)', bass: null }],
    ['G7(5/+9+)', { root: 7, suffix: '7(5/+9+)', bass: null }],
    ['D9/sus4', { root: 2, suffix: '9/sus4', bass: null }],
    ['Am(#5/add9)', { root: 9, suffix: 'm(#5/add9)', bass: null }],
    ['C7(9/#11)/Bb', { root: 0, suffix: '7(9/#11)', bass: 10 }],
  ])('parses %s', (symbol, expected) => {
    expect(parseChord(symbol)).toEqual(expected);
  });

  it.each(['', 'H7', 'Cuidado', 'c', 'C/X', 'N.C.', 'C/', 'C/b', 'C7/#'])(
    'rejects %j',
    (symbol) => {
      expect(parseChord(symbol)).toBeNull();
    },
  );
});

describe('formatChord', () => {
  it.each<[number, Spelling, string]>([
    [1, 'sharps', 'C#'],
    [1, 'flats', 'Db'],
    [1, 'neutral', 'C#'],
    [3, 'neutral', 'Eb'],
    [6, 'neutral', 'F#'],
    [8, 'neutral', 'Ab'],
    [10, 'neutral', 'Bb'],
  ])('spells pitch class %i with %s as %s', (root, spelling, expected) => {
    expect(formatChord({ root, suffix: '', bass: null }, spelling)).toBe(expected);
  });

  it('keeps the suffix verbatim and spells the bass', () => {
    expect(formatChord({ root: 3, suffix: 'm7(b5)', bass: 10 }, 'flats')).toBe('Ebm7(b5)/Bb');
  });
});

describe('transposeChord', () => {
  const transpose = (symbol: string, semitones: number, spelling: Spelling) => {
    const chord = parseChord(symbol);
    if (!chord) throw new Error(`invalid chord in test: ${symbol}`);
    return formatChord(transposeChord(chord, semitones), spelling);
  };

  it.each<[string, number, Spelling, string]>([
    ['C/G', 2, 'sharps', 'D/A'],
    ['F#m7', 1, 'flats', 'Gm7'],
    ['F#m7', 3, 'neutral', 'Am7'],
    ['Bb9', 2, 'flats', 'C9'],
    ['Bb9', 1, 'sharps', 'B9'],
    ['G7M', 5, 'flats', 'C7M'],
    ['G7M', 4, 'sharps', 'B7M'],
    ['D/F#', 3, 'flats', 'F/A'],
    ['C/E', 1, 'flats', 'Db/F'],
    ['Am7(b5)', -2, 'sharps', 'Gm7(b5)'],
  ])('%s by %i semitones (%s) is %s', (symbol, semitones, spelling, expected) => {
    expect(transpose(symbol, semitones, spelling)).toBe(expected);
  });

  it('returns to the same pitch classes after +n and -n for every interval', () => {
    const chord = { root: 6, suffix: 'm7', bass: 1 };
    for (let semitones = -12; semitones <= 12; semitones += 1) {
      expect(transposeChord(transposeChord(chord, semitones), -semitones)).toEqual(chord);
    }
  });

  it('returns the same chord after 12 semitones', () => {
    const chord = { root: 10, suffix: '9', bass: null };
    expect(transposeChord(chord, 12)).toEqual(chord);
  });
});
