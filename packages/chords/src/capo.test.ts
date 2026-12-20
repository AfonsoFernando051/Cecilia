import { describe, expect, it } from 'vitest';
import { openShapeCapos } from './capo';

describe('openShapeCapos', () => {
  it('lists the frets where the song is played with open-chord shapes', () => {
    // E soa em E (sem capo), D (2ª), C (4ª) e A (7ª).
    expect(openShapeCapos('E', 7)).toEqual([0, 2, 4, 7]);
  });

  it('finds the open shapes of a key that has none of its own', () => {
    // Bb: A na 1ª, G na 3ª, E na 6ª.
    expect(openShapeCapos('Bb', 7)).toEqual([1, 3, 6]);
  });

  it('uses the open minor shapes for a minor key', () => {
    // F#m: Em na 2ª, Dm na 4ª.
    expect(openShapeCapos('F#m', 7)).toEqual([2, 4]);
  });

  it('stays within the frets the capo can reach', () => {
    expect(openShapeCapos('E', 3)).toEqual([0, 2]);
  });

  it('suggests nothing for a key it cannot read', () => {
    expect(openShapeCapos('?', 7)).toEqual([]);
  });
});
