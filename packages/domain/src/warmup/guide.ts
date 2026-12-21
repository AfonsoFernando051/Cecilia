import type { Tone } from '@missa/chords';
import { exerciseNotes, type VocalTempo, type VoiceRange, type WarmupExercise } from './warmup';

/** O que a pessoa faz em cada parte: ouve o exemplo, prepara-se com o acorde, canta e respira. */
export type GuidePart = 'listen' | 'ready' | 'sing' | 'rest';

/** Um trecho do som que guia o exercício e o que fazer enquanto ele toca. */
export interface GuideTone extends Tone {
  readonly part: GuidePart;
}

/** O exercício, a altura e o andamento escolhidos. */
export interface GuideChoice {
  readonly exercise: WarmupExercise;
  readonly voice: VoiceRange;
  readonly tempo: VocalTempo;
}

/** Quanto dura cada nota do padrão, em segundos. */
const NOTE_SECONDS: Readonly<Record<VocalTempo, number>> = { slow: 0.8, normal: 0.6, fast: 0.45 };
/** O acorde que dá o tom antes do padrão. */
const CHORD_SECONDS = 1.2;
/** Tônica, terça maior e quinta. */
const CHORD = [0, 4, 7];
/** Tempo mínimo para respirar antes do próximo tom. */
const MIN_REST_SECONDS = 1;

const tonesOf = (notes: readonly number[], seconds: number, part: GuidePart): GuideTone[] =>
  notes.map((midi) => ({ notes: [midi], seconds, part }));

/** Quanto dura cada tom do exercício, em segundos inteiros; zero quando ele não usa a voz. */
export function guideSeconds({ exercise, voice, tempo }: GuideChoice): number {
  const notes = exerciseNotes(exercise, voice, 0).length;
  if (notes === 0) return 0;
  const sounding = 2 * (CHORD_SECONDS + notes * NOTE_SECONDS[tempo]);
  // Arredonda antes do teto: a soma de décimos passa do inteiro por um erro de ponto flutuante.
  return Math.ceil(Number((sounding + MIN_REST_SECONDS).toFixed(6)));
}

/**
 * O som que guia uma repetição, como numa aula de canto: o acorde do tom e o padrão, para ouvir;
 * o acorde e o padrão de novo, para cantar junto; e um respiro antes do próximo tom.
 */
export function guideOf(choice: GuideChoice, repetition: number): readonly GuideTone[] {
  const notes = exerciseNotes(choice.exercise, choice.voice, repetition);
  const [root] = notes;
  if (root === undefined) return [];
  const chord = (part: GuidePart): GuideTone => ({
    notes: CHORD.map((interval) => root + interval),
    seconds: CHORD_SECONDS,
    part,
  });
  const noteSeconds = NOTE_SECONDS[choice.tempo];
  const sounding = [
    chord('listen'),
    ...tonesOf(notes, noteSeconds, 'listen'),
    chord('ready'),
    ...tonesOf(notes, noteSeconds, 'sing'),
  ];
  const soundingSeconds = sounding.reduce((total, tone) => total + tone.seconds, 0);
  return [
    ...sounding,
    { notes: [], seconds: guideSeconds(choice) - soundingSeconds, part: 'rest' },
  ];
}

/** A repetição, a partir de zero, em que o exercício está depois de `elapsed` segundos. */
export function repetitionAt(elapsed: number, choice: GuideChoice): number {
  const seconds = guideSeconds(choice);
  return seconds === 0 ? 0 : Math.floor(elapsed / seconds);
}
