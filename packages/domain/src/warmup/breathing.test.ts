import { describe, expect, it } from 'vitest';
import { breathAt } from './breathing';

describe('breathAt', () => {
  it.each([
    [0, 'in', 1],
    [3, 'in', 4],
    [4, 'hold', 1],
    [8, 'out', 1],
    [15, 'out', 8],
    [16, 'in', 1],
  ] as const)('after %d seconds, says to breathe %s, beat %d', (elapsed, part, count) => {
    expect(breathAt(elapsed, 60)).toEqual({ part, count });
  });

  it('does not start a cycle that would not fit', () => {
    expect(breathAt(47, 60).part).toBe('out');
    expect(breathAt(48, 60).part).toBe('free');
    expect(breathAt(32, 45).part).toBe('free');
  });
});
