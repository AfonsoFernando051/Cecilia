import type { VocalSpan } from './span';

/**
 * Os exercícios do Treino vocal: as notas, a duração de cada uma e os limites de cada voz. O texto
 * fica no catálogo de textos. Padrões e limites são provisórios até a revisão de um profissional.
 */
export const WARMUP_EXERCISES = [
  'breathing',
  'relaxation',
  'lip-trill',
  'siren',
  'scales',
  'articulation',
] as const;

/** Exercícios para evoluir a voz: aparecem nas trilhas e no desaquecimento. */
export const TRAINING_EXERCISES = [
  'light-high',
  'low-descent',
  'find-note',
  'steps',
  'thirds',
  'echo',
  'leaps',
  'straight-tone',
  'swell',
  'long-tone',
  'slow-wave',
  'rising-wave',
  'free-vibrato',
  'head-descent',
  'passage',
  'recitation',
  'long-recitation',
  'melisma',
  'release',
] as const;

export type VocalExercise = (typeof WARMUP_EXERCISES)[number] | (typeof TRAINING_EXERCISES)[number];

const EXERCISES: readonly string[] = [...WARMUP_EXERCISES, ...TRAINING_EXERCISES];
export const isVocalExercise = (id: string): id is VocalExercise => EXERCISES.includes(id);

export type VoiceRange = 'low' | 'medium' | 'high';
/** A voz de quem treina: a extensão da pessoa ou, sem ela, uma das três alturas. */
export type Voice = VoiceRange | VocalSpan;
/** O andamento em que o som guia o exercício. */
export const VOCAL_TEMPOS = ['slow', 'normal', 'fast'] as const;
export type VocalTempo = (typeof VOCAL_TEMPOS)[number];

/**
 * O que se mede na voz: nota a nota; a firmeza de uma nota longa, em que o vibrato não conta; a nota
 * reta, em que ele conta; ou o próprio vibrato.
 */
export type VoiceCheck = 'notes' | 'steadiness' | 'straight' | 'vibrato';

interface Pattern {
  /** Semitons a partir da tônica, que é sempre a nota mais grave; vazio quando não usa a voz. */
  readonly intervals: readonly number[];
  /** Quantos tempos dura cada nota; sem isso, um. */
  readonly beats?: readonly number[];
  /** O tom desce até o chão da voz, em vez de subir até o teto. */
  readonly descending?: true;
  /** A pessoa canta sem o som e confere depois. */
  readonly unaided?: true;
  /** O que o microfone consegue medir; sem isso, nada. */
  readonly check?: VoiceCheck;
}

const SILENT: Pattern = { intervals: [] };
const FIVE_NOTES = [0, 2, 4, 5, 7, 5, 4, 2, 0];

const PATTERNS: Readonly<Record<VocalExercise, Pattern>> = {
  breathing: SILENT,
  relaxation: SILENT,
  'lip-trill': { intervals: FIVE_NOTES },
  siren: { intervals: [0, 7, 12, 7, 0] },
  scales: { intervals: FIVE_NOTES, check: 'notes' },
  articulation: { intervals: [0, 4, 7, 4, 0] },
  'light-high': { intervals: [0, 4, 7, 12, 7, 4, 0], check: 'notes' },
  'low-descent': {
    intervals: [7, 5, 4, 2, 0],
    beats: [1, 1, 1, 1, 2],
    descending: true,
    check: 'notes',
  },
  'find-note': { intervals: [0], beats: [4], check: 'notes' },
  steps: { intervals: [0, 2, 0, 4, 0, 5, 0, 7, 0], check: 'notes' },
  thirds: { intervals: [0, 4, 2, 5, 4, 7, 0], check: 'notes' },
  echo: { intervals: [0, 2, 4, 2, 0], unaided: true, check: 'notes' },
  leaps: { intervals: [0, 4, 0, 7, 0, 12, 0], check: 'notes' },
  'straight-tone': { intervals: [0], beats: [6], check: 'straight' },
  swell: { intervals: [0], beats: [8], check: 'steadiness' },
  'long-tone': { intervals: [0], beats: [10], check: 'steadiness' },
  'slow-wave': {
    intervals: [0, 1, 0, 1, 0, 1, 0, 1, 0],
    beats: [1, 1, 1, 1, 1, 1, 1, 1, 2],
    check: 'notes',
  },
  'rising-wave': {
    intervals: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    beats: [1, 1, 0.75, 0.75, 0.5, 0.5, 0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 3],
    check: 'vibrato',
  },
  'free-vibrato': { intervals: [0], beats: [8], check: 'vibrato' },
  'head-descent': { intervals: [12, 7, 4, 0], beats: [2, 1, 1, 2], check: 'notes' },
  passage: { intervals: [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0], check: 'notes' },
  recitation: { intervals: [0, 2, 0], beats: [6, 1, 2], check: 'notes' },
  'long-recitation': { intervals: [0, 2, 4, 2, 0], beats: [10, 1, 1, 1, 2], check: 'notes' },
  melisma: {
    intervals: [7, 5, 4, 5, 4, 2, 4, 2, 0],
    beats: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 2],
    check: 'notes',
  },
  release: { intervals: [7, 5, 4, 2, 0], beats: [1, 1, 1, 1, 2], descending: true, check: 'notes' },
};

/** Nota MIDI onde cada voz começa: Dó 3, Sol 3 e Dó 4. */
const START_NOTE: Readonly<Record<VoiceRange, number>> = { low: 48, medium: 55, high: 60 };

/**
 * Nota MIDI mais aguda que os exercícios pedem de cada voz: Ré♯4, Lá♯4 e Ré♯5. É o teto a que a
 * rotina "Antes do evento" sempre chegou; provisório até a pessoa informar a própria extensão.
 */
export const VOICE_CEILING: Readonly<Record<VoiceRange, number>> = {
  low: 63,
  medium: 70,
  high: 75,
};

/** Nota MIDI mais grave: um tom e meio abaixo do começo (Lá 2, Mi 3 e Lá 3); também provisória. */
export const VOICE_FLOOR: Readonly<Record<VoiceRange, number>> = { low: 45, medium: 52, high: 57 };

/** Do grave da pessoa até onde os exercícios começam: um tom e meio, como nas três alturas. */
const START_ABOVE_LOWEST = 3;
/** O maior salto dos exercícios. */
const OCTAVE = 12;

/** Onde os exercícios começam e até onde vão numa voz, em MIDI. */
export function limitsOf(voice: Voice) {
  if (typeof voice === 'string') {
    return { start: START_NOTE[voice], floor: VOICE_FLOOR[voice], ceiling: VOICE_CEILING[voice] };
  }
  const { lowest, highest } = voice;
  return {
    start: Math.max(lowest, Math.min(lowest + START_ABOVE_LOWEST, highest - OCTAVE)),
    floor: lowest,
    ceiling: highest,
  };
}

/** Anda de um em um até `farthest` e volta a zero, sem repetir os extremos. */
function backAndForth(position: number, farthest: number): number {
  if (farthest <= 0) return 0;
  const inCycle = position % (2 * farthest);
  return inCycle <= farthest ? inCycle : 2 * farthest - inCycle;
}

/**
 * As notas da repetição: o padrão do exercício, meio tom adiante a cada vez, até o limite da voz;
 * então volta, para nenhum exercício longo forçar. `stretch` são os semitons de extensão que a
 * pessoa já conquistou na trilha: alarga o agudo e, na metade do passo, o grave.
 */
export function exerciseNotes(
  exercise: VocalExercise,
  voice: Voice,
  repetition: number,
  stretch = 0,
): number[] {
  const { intervals, descending } = PATTERNS[exercise];
  if (intervals.length === 0) return [];
  const { start, floor, ceiling } = limitsOf(voice);
  const highest = ceiling + stretch - start - Math.max(...intervals);
  const lowest = start - (floor - Math.floor(stretch / 2));
  const tonic = descending
    ? start - backAndForth(repetition, lowest)
    : start + backAndForth(repetition, highest);
  return intervals.map((interval) => tonic + interval);
}

/** Quantos tempos dura cada nota do exercício. */
export function exerciseBeats(exercise: VocalExercise): readonly number[] {
  const { intervals, beats } = PATTERNS[exercise];
  return beats ?? intervals.map(() => 1);
}

/** Se a pessoa canta sem o som e confere depois. */
export const isUnaided = (exercise: VocalExercise) => PATTERNS[exercise].unaided === true;

/** O que se mede na voz de quem faz o exercício; nulo quando não há altura clara para medir. */
export const voiceCheckOf = (exercise: VocalExercise): VoiceCheck | null =>
  PATTERNS[exercise].check ?? null;
