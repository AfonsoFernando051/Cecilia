import { describe, expect, it } from 'vitest';
import { createSlidingWindow } from './sliding-window';

/** Amostra i vale i: cada janela mostra de onde veio. */
function ramp(from: number, length: number): Float32Array {
  return Float32Array.from({ length }, (_value, index) => from + index);
}

function windowsOf(blockSizes: readonly number[], size: number, hop: number): number[][] {
  const push = createSlidingWindow({ size, hop });
  const windows: number[][] = [];
  let next = 0;
  for (const blockSize of blockSizes) {
    push(ramp(next, blockSize), (window) => windows.push(Array.from(window)));
    next += blockSize;
  }
  return windows;
}

describe('createSlidingWindow', () => {
  it('waits for a full window before the first one', () => {
    expect(windowsOf([7], 8, 4)).toEqual([]);
    expect(windowsOf([8], 8, 4)).toEqual([[0, 1, 2, 3, 4, 5, 6, 7]]);
  });

  it('moves one hop at a time, overlapping the previous window', () => {
    expect(windowsOf([16], 8, 4)).toEqual([
      [0, 1, 2, 3, 4, 5, 6, 7],
      [4, 5, 6, 7, 8, 9, 10, 11],
      [8, 9, 10, 11, 12, 13, 14, 15],
    ]);
  });

  it.each([
    [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
    [[3, 5, 2, 9, 1]],
    [[128, 128, 128]],
    [[1000]],
    [[5, 300, 17, 64, 2]],
  ])('gives the same windows whatever the block sizes (%j)', (blockSizes) => {
    const total = blockSizes.reduce((sum, size) => sum + size, 0);
    const size = 16;
    const hop = 5;

    const windows = windowsOf(blockSizes, size, hop);

    const expected = [];
    for (let start = 0; start + size <= total; start += hop) {
      expected.push(Array.from(ramp(start, size)));
    }
    expect(windows).toEqual(expected);
  });

  it('accepts a hop as long as the window, without overlap', () => {
    expect(windowsOf([12], 4, 4)).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [8, 9, 10, 11],
    ]);
  });

  it.each([
    [0, 1],
    [8, 0],
    [8, 9],
    [8, 2.5],
  ])('refuses a window of %s samples with a hop of %s', (size, hop) => {
    expect(() => createSlidingWindow({ size, hop })).toThrow(RangeError);
  });
});
