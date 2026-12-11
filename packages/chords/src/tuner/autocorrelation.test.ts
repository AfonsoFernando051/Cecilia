import { describe, expect, it } from 'vitest';
import { createAutocorrelation } from './autocorrelation';

function direct(signal: Float64Array): number[] {
  return Array.from(signal, (_value, lag) => {
    let sum = 0;
    for (let index = 0; index + lag < signal.length; index += 1) {
      sum += (signal[index] ?? 0) * (signal[index + lag] ?? 0);
    }
    return sum;
  });
}

/** Sinal sem padrão simples, mas determinístico. */
function irregular(size: number): Float64Array {
  return Float64Array.from(
    { length: size },
    (_value, index) => Math.sin(index * index * 0.37) + 0.1,
  );
}

describe('createAutocorrelation', () => {
  it.each([2, 8, 64, 1024])('matches the direct sum at every lag for %s samples', (size) => {
    const signal = irregular(size);
    const autocorrelate = createAutocorrelation(size);

    const result = autocorrelate(signal);

    expect(result).toHaveLength(size);
    direct(signal).forEach((expected, lag) => expect(result[lag]).toBeCloseTo(expected, 9));
  });

  it('gives the same answer when reused for another signal', () => {
    const autocorrelate = createAutocorrelation(16);
    autocorrelate(irregular(16));
    const other = Float64Array.from({ length: 16 }, (_value, index) => (index % 3) - 1);

    const result = Array.from(autocorrelate(other));

    direct(other).forEach((expected, lag) => expect(result[lag]).toBeCloseTo(expected, 9));
  });

  it.each([0, 1, 3, 100])('refuses a size of %s, which is not a power of two above one', (size) => {
    expect(() => createAutocorrelation(size)).toThrow(RangeError);
  });

  it('refuses a signal of another size', () => {
    expect(() => createAutocorrelation(8)(new Float64Array(4))).toThrow(RangeError);
  });
});
