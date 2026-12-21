import { describe, expect, it } from 'vitest';
import { keyChord } from './key-chord';

describe('keyChord', () => {
  it('is the triad of the key, major or minor, with the tonic from C3 to B3', () => {
    expect(keyChord('C')).toEqual([48, 52, 55]);
    expect(keyChord('Am')).toEqual([57, 60, 64]);
    expect(keyChord('Bb')).toEqual([58, 62, 65]);
    expect(keyChord('F#m')).toEqual([54, 57, 61]);
  });

  it('is empty for a key it does not know', () => {
    expect(keyChord('H')).toEqual([]);
  });
});
