import { wavOf } from './wav';

/** Um trecho de som: as notas MIDI que soam juntas. Sem notas, é silêncio. */
export interface Tone {
  readonly notes: readonly number[];
  readonly seconds: number;
}

/** Volume das notas de referência: baixo, para não assustar nem saturar o alto-falante. */
const AMPLITUDE = 0.3;
/** Entrada e saída suaves de cada trecho, em segundos, para não estalar. */
const FADE_SECONDS = 0.03;
/**
 * Força de cada harmônico, do primeiro em diante. Uma senoide pura some no alto-falante do
 * celular e é mais difícil de imitar com a voz do que um som com harmônicos.
 */
const HARMONICS = [1, 0.4, 0.2, 0.1];
/** Amostras de um ciclo do timbre: a síntese só consulta a tabela, o que é leve no aparelho. */
const TABLE_SIZE = 2048;

const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Um ciclo do timbre, com pico 1. */
function createCycle(): Float32Array {
  const cycle = Float32Array.from({ length: TABLE_SIZE }, (_, i) =>
    HARMONICS.reduce(
      (sum, strength, harmonic) =>
        sum + strength * Math.sin((2 * Math.PI * (harmonic + 1) * i) / TABLE_SIZE),
      0,
    ),
  );
  const peak = Math.max(...cycle);
  return cycle.map((sample) => sample / peak);
}

const CYCLE = createCycle();

const samplesOf = (tone: Tone, sampleRate: number) => Math.round(tone.seconds * sampleRate);

function envelope(sample: number, total: number, fade: number): number {
  return Math.min(1, sample / fade, (total - 1 - sample) / fade);
}

/** Soma uma nota ao trecho. O volume se divide entre as notas do acorde. */
function addNote(section: Float32Array, midi: number, volume: number, sampleRate: number) {
  const step = (frequencyOf(midi) * TABLE_SIZE) / sampleRate;
  const fade = Math.max(1, Math.round(FADE_SECONDS * sampleRate));
  let position = 0;
  for (let i = 0; i < section.length; i += 1) {
    // O índice fica sempre dentro da tabela: a posição volta ao começo a cada ciclo.
    const sample = CYCLE[Math.floor(position)] as number;
    section[i] = (section[i] as number) + volume * envelope(i, section.length, fade) * sample;
    position = (position + step) % TABLE_SIZE;
  }
}

/** Os trechos, um depois do outro, em amostras mono de −1 a 1. */
export function synthesizeTones(tones: readonly Tone[], sampleRate: number): Float32Array {
  const samples = new Float32Array(
    tones.reduce((total, tone) => total + samplesOf(tone, sampleRate), 0),
  );
  let start = 0;
  for (const tone of tones) {
    const section = samples.subarray(start, start + samplesOf(tone, sampleRate));
    for (const midi of tone.notes)
      addNote(section, midi, AMPLITUDE / tone.notes.length, sampleRate);
    start += section.length;
  }
  return samples;
}

/**
 * O que falta tocar depois de `offset` segundos. O trecho que já começou vira silêncio até o
 * próximo: uma nota retomada no meio confundiria quem canta.
 */
export function tonesFrom(tones: readonly Tone[], offset: number): readonly Tone[] {
  let start = 0;
  return tones.flatMap((tone) => {
    const end = start + tone.seconds;
    const begun = start < offset;
    start = end;
    if (!begun) return [tone];
    return end > offset ? [{ notes: [], seconds: end - offset }] : [];
  });
}

/**
 * Arquivo WAV (PCM mono, 16 bits) com os trechos em seguida. Serve às notas de referência do
 * Treino vocal onde não há síntese de som.
 */
export function tonesWav(tones: readonly Tone[], sampleRate: number): Uint8Array {
  return wavOf(synthesizeTones(tones, sampleRate), sampleRate);
}
