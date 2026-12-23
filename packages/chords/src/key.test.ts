import { describe, expect, it } from 'vitest';
import {
  formatKey,
  listKeys,
  parseKey,
  shapeKey,
  semitonesBetween,
  spellingForKey,
  transposeKey,
} from './key';

const key = (name: string) => {
  const parsed = parseKey(name);
  if (!parsed) throw new Error(`invalid key in test: ${name}`);
  return parsed;
};

describe('parseKey', () => {
  it.each([
    ['C', { tonic: 0, mode: 'major' }],
    ['F#m', { tonic: 6, mode: 'minor' }],
    ['Bb', { tonic: 10, mode: 'major' }],
    ['Ebm', { tonic: 3, mode: 'minor' }],
    ['  G  ', { tonic: 7, mode: 'major' }],
  ])('parses %s', (name, expected) => {
    expect(parseKey(name)).toEqual(expected);
  });

  it.each(['', 'H', 'Cmaj', 'c', 'C##', 'Am7'])('rejects %j', (name) => {
    expect(parseKey(name)).toBeNull();
  });
});

describe('formatKey', () => {
  it.each([
    ['F#', 'F#'],
    ['Gb', 'F#'],
    ['C#', 'Db'],
    ['Ab', 'Ab'],
    ['C#m', 'C#m'],
    ['Dbm', 'C#m'],
    ['Ebm', 'D#m'],
    ['A#m', 'Bbm'],
  ])('spells %s canonically as %s', (input, expected) => {
    expect(formatKey(key(input))).toBe(expected);
  });
});

describe('spellingForKey', () => {
  it.each([
    ['C', 'neutral'],
    ['Am', 'neutral'],
    ['G', 'sharps'],
    ['Em', 'sharps'],
    ['F', 'flats'],
    ['Dm', 'flats'],
    ['F#', 'sharps'],
    ['Db', 'flats'],
  ])('%s uses %s', (name, expected) => {
    expect(spellingForKey(key(name))).toBe(expected);
  });
});

describe('transposeKey', () => {
  it('moves up and keeps the mode', () => {
    expect(formatKey(transposeKey(key('G'), 2))).toBe('A');
    expect(formatKey(transposeKey(key('Am'), 3))).toBe('Cm');
  });

  it('wraps around the octave in both directions', () => {
    expect(formatKey(transposeKey(key('C'), -1))).toBe('B');
    expect(formatKey(transposeKey(key('B'), 13))).toBe('C');
  });
});

describe('semitonesBetween', () => {
  it('returns the upward distance between tonics', () => {
    expect(semitonesBetween(key('G'), key('A'))).toBe(2);
    expect(semitonesBetween(key('A'), key('G'))).toBe(10);
    expect(semitonesBetween(key('C'), key('C'))).toBe(0);
  });
});

describe('listKeys', () => {
  it('lists the twelve major keys from C with canonical spelling', () => {
    expect(listKeys('major').map(formatKey)).toEqual([
      'C',
      'Db',
      'D',
      'Eb',
      'E',
      'F',
      'F#',
      'G',
      'Ab',
      'A',
      'Bb',
      'B',
    ]);
  });

  it('lists the twelve minor keys', () => {
    expect(listKeys('minor').map(formatKey)).toEqual([
      'Cm',
      'C#m',
      'Dm',
      'D#m',
      'Em',
      'Fm',
      'F#m',
      'Gm',
      'G#m',
      'Am',
      'Bbm',
      'Bm',
    ]);
  });
});

it('subtracts the fret without changing the mode or respelling an unchanged key', () => {
  expect(shapeKey('D', 2)).toBe('C');
  expect(shapeKey('Cm', 3)).toBe('Am');
  expect(shapeKey('Bb', 3)).toBe('G');
  expect(shapeKey('C#', 0)).toBe('C#');
  expect(shapeKey('C#', 12)).toBe('C#');
});
