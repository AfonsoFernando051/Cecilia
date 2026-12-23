import { median } from './median';
import type { VoiceReading } from './voice-reader';

/** Uma nota a cantar e quando, em segundos, no relógio das leituras. */
export interface TargetNote {
  readonly midi: number;
  readonly start: number;
  readonly end: number;
}

export interface NoteAssessment {
  readonly midi: number;
  /** Desvio até a nota, em cents; nulo quando não se ouviu o bastante para dizer. */
  readonly cents: number | null;
  /** Em quantas oitavas a pessoa cantou acima (positivo) ou abaixo da nota. */
  readonly octaves: number;
}

/** Notas mais curtas são passagem: a altura mal se firma, e o atraso pesa demais. */
const SHORTEST_NOTE_SECONDS = 0.3;
/** Fora do meio da nota ficam a entrada e a saída, que escorregam em qualquer voz. */
const ENTRY_SHARE = 0.25;
const EXIT_SHARE = 0.1;
/** Parte do meio da nota em que é preciso ouvir a voz para falar dela. */
const MIN_HEARD_SHARE = 0.5;
/** A pessoa reage e o aparelho atrasa: procura-se o atraso que melhor explica o conjunto. */
const DELAYS = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4];
/** Até quanto dois desvios são o mesmo. */
const ALIKE_CENTS = 50;

/** O desvio em cents até a nota na oitava mais próxima. */
export function foldOctave(semitones: number) {
  const octaves = Math.round(semitones / 12);
  return { cents: (semitones - 12 * octaves) * 100, octaves };
}

function assessOne(
  readings: readonly VoiceReading[],
  { midi, start, end }: TargetNote,
  delay: number,
): NoteAssessment {
  const length = end - start;
  const from = start + delay + ENTRY_SHARE * length;
  const to = end + delay - EXIT_SHARE * length;
  const inside = readings.filter(({ time }) => time >= from && time < to);
  const heard = inside.flatMap(({ pitch }) => (pitch === null ? [] : [pitch]));
  const pitch = median(heard);
  if (pitch === null || heard.length < MIN_HEARD_SHARE * inside.length) {
    return { midi, cents: null, octaves: 0 };
  }
  return { midi, ...foldOctave(pitch - midi) };
}

/**
 * Quanto um atraso explica o que se ouviu. Quem canta fora do tom sai para o mesmo lado em quase
 * todas as notas; no atraso errado, cada uma é comparada com a vizinha e o desvio se espalha. Por
 * isso contam primeiro as notas de desvio parecido e só depois a distância até a nota pedida.
 */
function fitOf(notes: readonly NoteAssessment[]): number {
  const heard = notes.flatMap(({ cents }) => (cents === null ? [] : [cents]));
  const center = median(heard);
  if (center === null) return 0;
  return heard.reduce((fit, cents) => {
    const apart = Math.abs(cents - center);
    const alike = apart <= ALIKE_CENTS ? 100 : 0;
    return fit + alike - (apart + Math.abs(cents) / 2) / notes.length;
  }, 0);
}

/**
 * Compara o que se cantou com as notas pedidas, uma a uma, pela mediana do meio de cada nota. O
 * vibrato e a entrada não contam contra a pessoa, e nota não ouvida é "não ouvi", nunca erro.
 */
export function assessNotes(
  readings: readonly VoiceReading[],
  targets: readonly TargetNote[],
): readonly NoteAssessment[] {
  const judged = targets.filter(({ start, end }) => end - start >= SHORTEST_NOTE_SECONDS - 1e-6);
  const [first, ...others] = DELAYS.map((delay) =>
    judged.map((target) => assessOne(readings, target, delay)),
  );
  return others.reduce((best, notes) => (fitOf(notes) > fitOf(best) ? notes : best), first ?? []);
}
