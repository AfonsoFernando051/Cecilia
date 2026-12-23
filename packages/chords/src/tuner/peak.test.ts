import { describe, expect, it } from 'vitest';
import { peakHeight, peakPosition } from './peak';

/** Amostras de uma parábola com vértice em `vertex` e altura 1, nos índices de 0 a length − 1. */
function parabola(length: number, vertex: number, width: number): Float64Array {
  return Float64Array.from({ length }, (_v, index) => 1 - width * (index - vertex) ** 2);
}

describe('peakHeight', () => {
  it('finds the height of the parabola through the peak and its two neighbours', () => {
    const values = parabola(3, 1.25, 1);

    expect(peakHeight(values, 1)).toBeCloseTo(1, 12);
  });

  it('keeps the value of a flat top', () => {
    expect(peakHeight(Float64Array.from([0.7, 0.7, 0.7]), 1)).toBe(0.7);
  });
});

describe('peakPosition', () => {
  it('finds the vertex between two samples', () => {
    expect(peakPosition(parabola(21, 10.3, 0.0004), 10)).toBeCloseTo(10.3, 9);
  });

  it('fits only the top of the peak, not the sides that are no longer a parabola', () => {
    // Do 16 ao 24, o topo é parábola com vértice em 20,4; fora dele, os lados são outra coisa.
    const values = parabola(41, 20.4, 0.0005).map((value, index) => {
      if (index < 16) return 0.95;
      return index > 24 ? 0.985 : value;
    });

    expect(peakPosition(values, 20)).toBeCloseTo(20.4, 9);
  });

  it('keeps the sample itself when the top does not curve down', () => {
    // Os vizinhos afundam quase até o limite do topo e os seguintes voltam quase ao pico.
    const values = Float64Array.from([0, 0.9999, 0.9905, 1, 0.9905, 0.999, 0]);

    expect(peakPosition(values, 3)).toBe(3);
  });
});
