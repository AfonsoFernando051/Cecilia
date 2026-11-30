import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('is 21 between black and white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('is 1 between identical colors', () => {
    expect(contrastRatio('#14243D', '#14243D')).toBeCloseTo(1, 5);
  });

  it('does not depend on argument order', () => {
    expect(contrastRatio('#C9A45C', '#FFFFFF')).toBeCloseTo(
      contrastRatio('#FFFFFF', '#C9A45C'),
      10,
    );
  });

  it('matches the documented gold-on-white value', () => {
    expect(contrastRatio('#C9A45C', '#FFFFFF')).toBeCloseTo(2.35, 2);
  });

  it('rejects malformed colors', () => {
    expect(() => contrastRatio('navy', '#FFFFFF')).toThrow(RangeError);
  });
});
