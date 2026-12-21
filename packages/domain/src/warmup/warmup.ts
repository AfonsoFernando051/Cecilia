import type { MinistryEvent } from '../events/types';

/**
 * Aquecimento vocal: rotinas curtas para quem canta, antes do evento ou a qualquer hora. O texto
 * de cada exercício fica no catálogo de textos; aqui ficam a ordem, o tempo e as notas.
 */
export const WARMUP_EXERCISES = [
  'breathing',
  'relaxation',
  'lip-trill',
  'siren',
  'scales',
  'articulation',
] as const;
export type WarmupExercise = (typeof WARMUP_EXERCISES)[number];

export type WarmupRoutine = 'before-event' | 'quick' | 'full';
export type VoiceRange = 'low' | 'medium' | 'high';

export interface WarmupStep {
  readonly exercise: WarmupExercise;
  readonly seconds: number;
}

const step = (exercise: WarmupExercise, seconds: number): WarmupStep => ({ exercise, seconds });

/** Toda rotina começa pelo corpo e pelo ar, antes de usar a voz. */
export const WARMUP_ROUTINES: Readonly<Record<WarmupRoutine, readonly WarmupStep[]>> = {
  'before-event': [
    step('breathing', 60),
    step('relaxation', 60),
    step('lip-trill', 90),
    step('siren', 60),
    step('scales', 120),
    step('articulation', 90),
  ],
  quick: [
    step('breathing', 45),
    step('lip-trill', 60),
    step('siren', 45),
    step('articulation', 30),
  ],
  full: [
    step('breathing', 120),
    step('relaxation', 120),
    step('lip-trill', 150),
    step('siren', 120),
    step('scales', 240),
    step('articulation', 150),
  ],
};

/** Um exercício avulso, fora das rotinas. */
const SINGLE_EXERCISE_SECONDS = 60;

export const isWarmupRoutine = (id: string): id is WarmupRoutine =>
  Object.hasOwn(WARMUP_ROUTINES, id);
const isExercise = (id: string): id is WarmupExercise =>
  (WARMUP_EXERCISES as readonly string[]).includes(id);

/** O endereço `/warmup/<id>` abre uma rotina ou um exercício avulso. */
export const isWarmupId = (id: string): id is WarmupRoutine | WarmupExercise =>
  isWarmupRoutine(id) || isExercise(id);

export function stepsOf(id: WarmupRoutine | WarmupExercise): readonly WarmupStep[] {
  return isWarmupRoutine(id) ? WARMUP_ROUTINES[id] : [step(id, SINGLE_EXERCISE_SECONDS)];
}

export const routineSeconds = (id: WarmupRoutine | WarmupExercise) =>
  stepsOf(id).reduce((total, current) => total + current.seconds, 0);

/** Nota MIDI onde cada voz começa: Dó 3, Sol 3 e Dó 4. */
const START_NOTE: Readonly<Record<VoiceRange, number>> = { low: 48, medium: 55, high: 60 };

/** Intervalos, em semitons, que cada exercício canta; sem notas, o exercício não usa a voz. */
const PATTERNS: Readonly<Record<WarmupExercise, readonly number[]>> = {
  breathing: [],
  relaxation: [],
  'lip-trill': [0, 2, 4, 5, 7, 5, 4, 2, 0],
  siren: [0, 7, 12, 7, 0],
  scales: [0, 2, 4, 5, 7, 5, 4, 2, 0],
  articulation: [0, 4, 7, 4, 0],
};

/**
 * Nota MIDI mais aguda que o aquecimento pede de cada voz: Ré♯4, Lá♯4 e Ré♯5. É o teto a que a
 * rotina "Antes do evento" sempre chegou; provisório até a pessoa informar a própria extensão.
 */
export const VOICE_CEILING: Readonly<Record<VoiceRange, number>> = {
  low: 63,
  medium: 70,
  high: 75,
};

/** Quanto dura cada nota de referência, em segundos. */
export const REFERENCE_NOTE_SECONDS = 0.6;
/** Cada exercício cantado repete o padrão em outro tom; o tempo decide a repetição. */
const SECONDS_PER_REPETITION = 15;

/** A repetição, a partir de zero, em que o exercício está depois de `elapsed` segundos. */
export const repetitionAt = (elapsed: number) => Math.floor(elapsed / SECONDS_PER_REPETITION);

/** Sobe de um em um até `highest` e volta a zero, sem repetir os extremos. */
function upAndDown(position: number, highest: number): number {
  if (highest <= 0) return 0;
  const inCycle = position % (2 * highest);
  return inCycle <= highest ? inCycle : 2 * highest - inCycle;
}

/**
 * As notas da repetição: o padrão do exercício, meio tom acima a cada vez, até a nota mais aguda
 * chegar ao teto da voz; então desce de volta, para nenhum exercício longo forçar o agudo.
 */
export function exerciseNotes(
  exercise: WarmupExercise,
  voice: VoiceRange,
  repetition: number,
): number[] {
  const pattern = PATTERNS[exercise];
  if (pattern.length === 0) return [];
  const highestShift = VOICE_CEILING[voice] - START_NOTE[voice] - Math.max(...pattern);
  const start = START_NOTE[voice] + upAndDown(repetition, highestShift);
  return pattern.map((interval) => start + interval);
}

/** A sugestão aparece a partir desta antecedência e some quando o evento começa. */
export const WARMUP_LEAD_MINUTES = 60;
const MINUTE = 60_000;

export interface WarmupSuggestionOptions {
  /** A pessoa quer a sugestão antes dos eventos. */
  readonly enabled: boolean;
  /** Eventos em que a pessoa tocou em "Agora não". */
  readonly dismissed: readonly string[];
}

/**
 * O evento para o qual sugerir o aquecimento: o primeiro que começa dentro da próxima hora e
 * ainda não começou. Evento cancelado ou dispensado não conta.
 */
export function warmupSuggestion(
  events: readonly MinistryEvent[],
  now: Date,
  { enabled, dismissed }: WarmupSuggestionOptions,
): MinistryEvent | null {
  if (!enabled) return null;
  const candidates = events.filter((event) => {
    const untilStart = Date.parse(event.startsAt) - now.getTime();
    return (
      event.status === 'scheduled' &&
      !dismissed.includes(event.id) &&
      untilStart > 0 &&
      untilStart <= WARMUP_LEAD_MINUTES * MINUTE
    );
  });
  return [...candidates].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null;
}

/** Escolhas do Treino vocal no aparelho: não acompanham a conta. */
export interface VocalSettings {
  /** Sugerir o aquecimento antes dos eventos. */
  readonly suggest: boolean;
  readonly voice: VoiceRange;
  /** Eventos em que a pessoa tocou em "Agora não"; os mais recentes ficam. */
  readonly dismissed: readonly string[];
}

export const DEFAULT_VOCAL_SETTINGS: VocalSettings = {
  suggest: true,
  voice: 'medium',
  dismissed: [],
};

const MAX_DISMISSED = 30;
const isVoice = (value: unknown): value is VoiceRange =>
  value === 'low' || value === 'medium' || value === 'high';

/** Lê o que o aparelho guardou: escolhas que não se reconhecem voltam ao padrão. */
export function readVocalSettings(stored: unknown): VocalSettings {
  if (typeof stored !== 'object' || stored === null) return DEFAULT_VOCAL_SETTINGS;
  const { suggest, voice, dismissed } = stored as Record<string, unknown>;
  return {
    suggest: typeof suggest === 'boolean' ? suggest : DEFAULT_VOCAL_SETTINGS.suggest,
    voice: isVoice(voice) ? voice : DEFAULT_VOCAL_SETTINGS.voice,
    dismissed: Array.isArray(dismissed)
      ? dismissed.filter((id): id is string => typeof id === 'string').slice(-MAX_DISMISSED)
      : [],
  };
}
