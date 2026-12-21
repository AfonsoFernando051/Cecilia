import type { Tone } from '@missa/chords';
import {
  exerciseBeats,
  exerciseNotes,
  isUnaided,
  type VocalExercise,
  type VocalTempo,
  type VoiceRange,
} from './exercises';

/**
 * O que a pessoa faz em cada parte: ouve o exemplo, prepara-se com o acorde, canta, confere (só
 * quando cantou sem o som) e respira.
 */
export type GuidePart = 'listen' | 'ready' | 'sing' | 'check' | 'rest';

/** Um trecho do som que guia o exercício e o que fazer enquanto ele toca. */
export interface GuideTone extends Tone {
  readonly part: GuidePart;
  /** A nota do momento, em MIDI, mesmo quando ela não soa; nula no acorde e no respiro. */
  readonly target: number | null;
}

/** O exercício, a altura e o andamento escolhidos. */
export interface GuideChoice {
  readonly exercise: VocalExercise;
  readonly voice: VoiceRange;
  readonly tempo: VocalTempo;
  /** Semitons de extensão já conquistados; sem isso, os limites da voz. */
  readonly stretch?: number;
  /** O microfone ouve a voz: o som se cala na vez de cantar, para ele não ouvir o próprio app. */
  readonly listening?: boolean;
}

/** Quanto dura cada tempo do padrão, em segundos. */
const BEAT_SECONDS: Readonly<Record<VocalTempo, number>> = { slow: 0.8, normal: 0.6, fast: 0.45 };
/** O acorde que dá o tom antes do padrão. */
const CHORD_SECONDS = 1.2;
/** Tônica, terça maior e quinta. */
const CHORD = [0, 4, 7];
/** Tempo mínimo para respirar antes do próximo tom. */
const MIN_REST_SECONDS = 1;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Quanto dura cada tom do exercício, em segundos inteiros; zero quando ele não usa a voz. */
export function guideSeconds({ exercise, tempo, listening = false }: GuideChoice): number {
  const beats = sum(exerciseBeats(exercise));
  if (beats === 0) return 0;
  const patterns = isUnaided(exercise) && !listening ? 3 : 2;
  const sounding = 2 * CHORD_SECONDS + patterns * beats * BEAT_SECONDS[tempo];
  // Arredonda antes do teto: a soma de décimos passa do inteiro por um erro de ponto flutuante.
  return Math.ceil(Number((sounding + MIN_REST_SECONDS).toFixed(6)));
}

/**
 * O som que guia uma repetição, como numa aula de canto: o acorde do tom e o padrão, para ouvir;
 * o acorde e o padrão de novo, para cantar junto; e um respiro antes do próximo tom. No exercício
 * sem ajuda, a vez de cantar é silêncio, e o padrão volta depois para a pessoa conferir. Com o
 * microfone, a vez de cantar também é silêncio, e o resultado toma o lugar da conferência.
 */
export function guideOf(choice: GuideChoice, repetition: number): readonly GuideTone[] {
  const { exercise, voice, tempo, stretch, listening = false } = choice;
  const notes = exerciseNotes(exercise, voice, repetition, stretch);
  if (notes.length === 0) return [];
  const tonic = Math.min(...notes);
  const beats = exerciseBeats(exercise);
  const unaided = isUnaided(exercise);
  const checks = unaided && !listening;
  const chord = (part: GuidePart): GuideTone => ({
    notes: CHORD.map((interval) => tonic + interval),
    seconds: CHORD_SECONDS,
    part,
    target: null,
  });
  const pattern = (part: GuidePart, silent = false): GuideTone[] =>
    notes.map((midi, index) => ({
      notes: silent ? [] : [midi],
      seconds: (beats[index] ?? 1) * BEAT_SECONDS[tempo],
      part,
      target: midi,
    }));
  const sounding = [
    chord('listen'),
    ...pattern('listen'),
    chord('ready'),
    ...pattern('sing', unaided || listening),
    ...(checks ? pattern('check') : []),
  ];
  const rest = guideSeconds(choice) - sum(sounding.map((tone) => tone.seconds));
  return [...sounding, { notes: [], seconds: rest, part: 'rest', target: null }];
}

/** A repetição, a partir de zero, em que o exercício está depois de `elapsed` segundos. */
export function repetitionAt(elapsed: number, choice: GuideChoice): number {
  const seconds = guideSeconds(choice);
  return seconds === 0 ? 0 : Math.floor(elapsed / seconds);
}
