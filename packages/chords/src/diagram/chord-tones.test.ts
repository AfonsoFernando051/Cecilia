import { describe, expect, it } from 'vitest';
import { chordTones } from './chord-tones';

const required = (suffix: string) => chordTones(suffix)?.required;

describe('chordTones', () => {
  it.each([
    ['', [0, 4, 7]],
    ['m', [0, 3, 7]],
    ['-', [0, 3, 7]],
    ['min', [0, 3, 7]],
    ['5', [0, 7]],
    ['7', [0, 4, 10]],
    ['7M', [0, 4, 11]],
    ['maj7', [0, 4, 11]],
    ['M7', [0, 4, 11]],
    ['m7', [0, 3, 10]],
    ['m7M', [0, 3, 11]],
    ['m(maj7)', [0, 3, 11]],
    ['6', [0, 4, 9]],
    ['m6', [0, 3, 9]],
    ['9', [0, 4, 10, 2]],
    ['7M(9)', [0, 4, 11, 2]],
    ['add9', [0, 4, 2]],
    ['2', [0, 4, 2]],
    ['6/9', [0, 4, 9, 2]],
    ['sus4', [0, 5, 7]],
    ['4', [0, 5, 7]],
    ['sus2', [0, 2, 7]],
    ['7sus4', [0, 5, 10]],
    ['4(9)', [0, 5, 2]],
    ['dim', [0, 3, 6]],
    ['°', [0, 3, 6]],
    ['dim7', [0, 3, 6, 9]],
    ['°7', [0, 3, 6, 9]],
    ['m7(b5)', [0, 3, 6, 10]],
    ['ø', [0, 3, 6, 10]],
    ['aug', [0, 4, 8]],
    ['+', [0, 4, 8]],
    ['7(#5)', [0, 4, 8, 10]],
    ['7(b9)', [0, 4, 10, 1]],
    ['7(#9)', [0, 4, 10, 3]],
    ['7(#11)', [0, 4, 10, 6]],
    ['7(13)', [0, 4, 10, 9]],
    ['7(13-)', [0, 4, 10, 8]],
    ['7(b13)', [0, 4, 10, 8]],
    ['13', [0, 4, 10, 9]],
    ['11', [0, 4, 10, 5]],
    ['m9', [0, 3, 10, 2]],
  ])('reads %j as the required offsets %j', (suffix, expected) => {
    expect([...(required(suffix) ?? [])].sort((a, b) => a - b)).toEqual(
      [...expected].sort((a, b) => a - b),
    );
  });

  it('lets the fifth go when the chord has a seventh or an extension', () => {
    expect(chordTones('7')?.optional).toContain(7);
    expect(chordTones('m7')?.optional).toContain(7);
    expect(chordTones('9')?.optional).toEqual(expect.arrayContaining([7]));
  });

  it('lets the intermediate extensions go in a thirteenth chord', () => {
    expect(chordTones('13')?.optional).toEqual(expect.arrayContaining([7, 2, 5]));
  });

  it('keeps the fifth of a triad', () => {
    expect(chordTones('')?.optional).toEqual([]);
    expect(chordTones('m')?.optional).toEqual([]);
  });

  it.each(['alt', '7alt', 'foo', '99', '7(', 'maj'.repeat(0) + 'x'])(
    'does not guess the notes of %j',
    (suffix) => {
      expect(chordTones(suffix)).toBeNull();
    },
  );
});
