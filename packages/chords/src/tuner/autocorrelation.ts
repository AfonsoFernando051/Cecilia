function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 1 && (value & (value - 1)) === 0;
}

/** Tabela da permutação por inversão de bits da FFT radix-2. */
function bitReversal(size: number): Uint32Array {
  const table = new Uint32Array(size);
  for (let index = 1, reversed = 0; index < size; index += 1) {
    let bit = size >> 1;
    for (; reversed & bit; bit >>= 1) reversed ^= bit;
    reversed ^= bit;
    table[index] = reversed;
  }
  return table;
}

function swap(values: Float64Array, first: number, second: number): void {
  const kept = values[first] ?? 0;
  values[first] = values[second] ?? 0;
  values[second] = kept;
}

/** FFT radix-2 no lugar, com a permutação e os fatores de giro calculados uma vez. */
function createFft(size: number): (real: Float64Array, imaginary: Float64Array) => void {
  const reversal = bitReversal(size);
  const cosines = Float64Array.from({ length: size / 2 }, (_v, k) =>
    Math.cos((-2 * Math.PI * k) / size),
  );
  const sines = Float64Array.from({ length: size / 2 }, (_v, k) =>
    Math.sin((-2 * Math.PI * k) / size),
  );

  return (real, imaginary) => {
    for (let index = 0; index < size; index += 1) {
      const target = reversal[index] ?? 0;
      if (index < target) {
        swap(real, index, target);
        swap(imaginary, index, target);
      }
    }
    for (let length = 2; length <= size; length <<= 1) {
      const half = length / 2;
      const step = size / length;
      for (let start = 0; start < size; start += length) {
        for (let k = 0; k < half; k += 1) {
          const even = start + k;
          const odd = even + half;
          const cos = cosines[k * step] ?? 0;
          const sin = sines[k * step] ?? 0;
          const oddReal = (real[odd] ?? 0) * cos - (imaginary[odd] ?? 0) * sin;
          const oddImaginary = (real[odd] ?? 0) * sin + (imaginary[odd] ?? 0) * cos;
          real[odd] = (real[even] ?? 0) - oddReal;
          imaginary[odd] = (imaginary[even] ?? 0) - oddImaginary;
          real[even] = (real[even] ?? 0) + oddReal;
          imaginary[even] = (imaginary[even] ?? 0) + oddImaginary;
        }
      }
    }
  };
}

/**
 * Autocorrelação r(τ) = Σ x[j]·x[j+τ], para τ de 0 a size − 1, calculada por FFT em O(N log N)
 * (ADR-033). Os buffers são alocados uma vez; a saída é reaproveitada a cada chamada.
 */
export function createAutocorrelation(size: number): (signal: Float64Array) => Float64Array {
  if (!isPowerOfTwo(size)) throw new RangeError(`autocorrelation size must be a power of two`);
  // Com o dobro do tamanho, a correlação circular da FFT vira a linear.
  const padded = size * 2;
  const fft = createFft(padded);
  const real = new Float64Array(padded);
  const imaginary = new Float64Array(padded);
  const output = new Float64Array(size);

  return (signal) => {
    if (signal.length !== size) throw new RangeError(`expected ${size} samples`);
    real.fill(0);
    imaginary.fill(0);
    real.set(signal);
    fft(real, imaginary);
    for (let index = 0; index < padded; index += 1) {
      real[index] = (real[index] ?? 0) ** 2 + (imaginary[index] ?? 0) ** 2;
      imaginary[index] = 0;
    }
    // O espectro de potência é real e par: a transformada direta dá a inversa vezes o tamanho.
    fft(real, imaginary);
    for (let lag = 0; lag < size; lag += 1) output[lag] = (real[lag] ?? 0) / padded;
    return output;
  };
}
