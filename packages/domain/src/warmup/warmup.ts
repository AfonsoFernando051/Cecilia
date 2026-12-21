import type { MinistryEvent } from '../events/types';

import { isVocalExercise, type VocalExercise } from './exercises';

/** Aquecimento vocal: rotinas curtas para quem canta, antes ou depois do evento ou a qualquer hora. */
export type WarmupRoutine = 'before-event' | 'quick' | 'full' | 'cool-down';

export interface WarmupStep {
  readonly exercise: VocalExercise;
  readonly seconds: number;
}

const step = (exercise: VocalExercise, seconds: number): WarmupStep => ({ exercise, seconds });

/** Toda rotina começa pelo ar, antes de usar a voz. */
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
  'cool-down': [step('breathing', 45), step('release', 90), step('relaxation', 45)],
};

/** Um exercício avulso, fora das rotinas. */
const SINGLE_EXERCISE_SECONDS = 60;

export const isWarmupRoutine = (id: string): id is WarmupRoutine =>
  Object.hasOwn(WARMUP_ROUTINES, id);

/** O endereço `/vocal/<id>` abre uma rotina ou um exercício avulso. */
export const isWarmupId = (id: string): id is WarmupRoutine | VocalExercise =>
  isWarmupRoutine(id) || isVocalExercise(id);

export function stepsOf(id: WarmupRoutine | VocalExercise): readonly WarmupStep[] {
  return isWarmupRoutine(id) ? WARMUP_ROUTINES[id] : [step(id, SINGLE_EXERCISE_SECONDS)];
}

/** Quanto duram os passos, somados. */
export const stepsSeconds = (steps: readonly WarmupStep[]) =>
  steps.reduce((total, current) => total + current.seconds, 0);

export const routineSeconds = (id: WarmupRoutine | VocalExercise) => stepsSeconds(stepsOf(id));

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
