import type { PcmBlock } from '../tuner/tuner';

/**
 * Voz sintética para os testes: harmônicos com os formantes de uma vogal, na altura que se pedir
 * a cada instante, com ruído de fundo. Não substitui a voz real, que tem consoantes, sopro e eco.
 */
export interface SyntheticVoice {
  /** Altura em cada instante, em semitons MIDI com fração; nula é silêncio. */
  readonly pitchAt: (second: number) => number | null;
  readonly seconds: number;
  readonly vowel?: keyof typeof FORMANTS;
  /** Relação entre a voz e o ruído, em dB. */
  readonly signalToNoise?: number;
  readonly sampleRate?: number;
  readonly blockSize?: number;
}

/** Centro e largura de cada formante, em Hz. */
const FORMANTS = {
  a: [
    [750, 90],
    [1200, 110],
    [2600, 170],
  ],
  i: [
    [300, 60],
    [2250, 120],
    [3000, 200],
  ],
  u: [
    [330, 60],
    [750, 90],
    [2400, 170],
  ],
} as const;
const HARMONICS = 24;
const HIGHEST_HARMONIC = 8000;
const VOICE_LEVEL = 0.1;

/** Gerador congruente com semente fixa: o mesmo ruído em toda execução. */
function createNoise(seed = 7): () => number {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());
}

const gainAt = (frequency: number, vowel: keyof typeof FORMANTS) =>
  FORMANTS[vowel].reduce(
    (gain, [center, width]) => gain + 1 / (1 + ((frequency - center) / width) ** 2),
    0.05,
  );

function sing({ pitchAt, seconds, vowel = 'a', sampleRate = 48_000 }: SyntheticVoice) {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  let phase = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const midi = pitchAt(index / sampleRate);
    if (midi === null) continue;
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    phase += (2 * Math.PI * frequency) / sampleRate;
    let sample = 0;
    for (let n = 1; n <= HARMONICS && n * frequency < HIGHEST_HARMONIC; n += 1) {
      sample += (gainAt(n * frequency, vowel) / n) * Math.sin(n * phase);
    }
    samples[index] = sample;
  }
  return samples;
}

/** A voz em blocos, como o microfone os entrega. */
export function syntheticVoice(voice: SyntheticVoice): PcmBlock[] {
  const { signalToNoise = 20, sampleRate = 48_000, blockSize = 1024 } = voice;
  const samples = sing(voice);
  const sounding = samples.filter((sample) => sample !== 0);
  const level = Math.sqrt(
    sounding.reduce((sum, sample) => sum + sample * sample, 0) / Math.max(1, sounding.length),
  );
  const noise = createNoise();
  const noiseLevel = VOICE_LEVEL * 10 ** (-signalToNoise / 20);
  const mixed = samples.map(
    (sample) => (level === 0 ? 0 : (sample / level) * VOICE_LEVEL) + noiseLevel * noise(),
  );
  return Array.from({ length: Math.ceil(mixed.length / blockSize) }, (_, block) => ({
    samples: mixed.subarray(block * blockSize, (block + 1) * blockSize),
    sampleRate,
  }));
}

/** Uma nota com vibrato: `extent` cents para cada lado, `rate` ondas por segundo. */
export const vibratoAt =
  (midi: number, extent: number, rate = 5.5) =>
  (second: number) =>
    midi + (extent / 100) * Math.sin(2 * Math.PI * rate * second);
