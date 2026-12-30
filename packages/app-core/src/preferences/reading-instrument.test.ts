import { describe, expect, it } from 'vitest';
import { isBass, isReadingInstrument, READING_INSTRUMENTS } from './reading-instrument';

describe('reading instruments', () => {
  it('offers the guitar first and the two basses', () => {
    expect(READING_INSTRUMENTS).toEqual(['guitar', 'bass-4', 'bass-5']);
    expect(READING_INSTRUMENTS.filter(isBass)).toEqual(['bass-4', 'bass-5']);
  });

  it.each([null, '', 'violin', 4])('refuses a stored value it does not know: %s', (value) => {
    expect(isReadingInstrument(value)).toBe(false);
  });
});
