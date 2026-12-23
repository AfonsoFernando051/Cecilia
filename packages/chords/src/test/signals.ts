/**
 * Sinais sintéticos para os testes do afinador (ADR-033). Determinísticos: o ruído usa semente.
 * Só os testes importam este arquivo.
 */

/** Gerador pseudoaleatório mulberry32, de 0 (inclusive) a 1 (exclusive). */
export function seededRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

export interface ToneOptions {
  readonly frequency: number;
  readonly sampleRate: number;
  readonly length: number;
  /** Amplitude de cada harmônico, a começar pela fundamental. Padrão: senoide pura. */
  readonly partials?: readonly number[];
  readonly phase?: number;
  /** Pico do sinal. */
  readonly peak?: number;
  /** Amostra inicial, para continuar um tom em blocos. */
  readonly offset?: number;
}

export function tone({
  frequency,
  sampleRate,
  length,
  partials = [1],
  phase = 0,
  peak = 0.5,
  offset = 0,
}: ToneOptions): Float32Array {
  const raw = Float64Array.from({ length }, (_value, index) =>
    partials.reduce(
      (sum, amplitude, harmonic) =>
        sum +
        amplitude *
          Math.sin(
            (2 * Math.PI * frequency * (harmonic + 1) * (index + offset)) / sampleRate +
              phase * (harmonic + 1),
          ),
      0,
    ),
  );
  const loudest = partials.reduce((sum, amplitude) => sum + Math.abs(amplitude), 0);
  return Float32Array.from(raw, (value) => (value / loudest) * peak);
}

function rms(signal: Float32Array): number {
  return Math.sqrt(signal.reduce((sum, value) => sum + value * value, 0) / signal.length);
}

/** Soma ruído branco gaussiano com a relação sinal-ruído pedida, em dB. */
export function withNoise(
  signal: Float32Array,
  { snrDb, seed }: { snrDb: number; seed: number },
): Float32Array {
  const random = seededRandom(seed);
  const sigma = rms(signal) / 10 ** (snrDb / 20);
  return Float32Array.from(signal, (value) => value + sigma * gaussian(random));
}

export function whiteNoise({
  length,
  rms: level,
  seed,
}: {
  length: number;
  rms: number;
  seed: number;
}): Float32Array {
  const random = seededRandom(seed);
  return Float32Array.from({ length }, () => level * gaussian(random));
}

/**
 * Corda beliscada pelo algoritmo de Karplus-Strong: um ruído que circula num atraso de N
 * amostras com um filtro de média, que decai. A frequência real é taxa / (N + 0,5).
 */
export function pluckedString({
  frequency,
  sampleRate,
  seconds,
  seed,
  peak = 0.5,
}: {
  frequency: number;
  sampleRate: number;
  seconds: number;
  seed: number;
  peak?: number;
}): { readonly samples: Float32Array; readonly frequency: number } {
  const delay = Math.round(sampleRate / frequency - 0.5);
  const decay = 0.996;
  const random = seededRandom(seed);
  const samples = new Float32Array(Math.round(sampleRate * seconds));
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] =
      index <= delay
        ? (random() * 2 - 1) * peak
        : 0.5 * ((samples[index - delay] ?? 0) + (samples[index - delay - 1] ?? 0)) * decay;
  }
  return { samples, frequency: sampleRate / (delay + 0.5) };
}

export function cents(frequency: number, target: number): number {
  return 1200 * Math.log2(frequency / target);
}

export function midiFrequency(midi: number, referenceA4 = 440): number {
  return referenceA4 * 2 ** ((midi - 69) / 12);
}
