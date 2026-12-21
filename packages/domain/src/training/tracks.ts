import type { VocalExercise } from '../warmup/exercises';
import { stepsSeconds, type WarmupStep } from '../warmup/warmup';

/**
 * Trilhas para evoluir a voz, uma habilidade por trilha: extensão, afinação, sustentação, vibrato,
 * passagem entre registros e salmo. Cada nível pede um pouco mais que o anterior.
 */
export const VOCAL_TRACKS = ['range', 'tuning', 'steady', 'vibrato', 'registers', 'psalm'] as const;
export type VocalTrack = (typeof VOCAL_TRACKS)[number];

export interface TrackLevel {
  readonly steps: readonly WarmupStep[];
  /** Semitons além do teto da voz; só a extensão alarga. */
  readonly stretch: number;
}

const step = (exercise: VocalExercise, seconds: number): WarmupStep => ({ exercise, seconds });
const level = (...steps: readonly WarmupStep[]): TrackLevel => ({ steps, stretch: 0 });

/** Os mesmos exercícios em todos os níveis: o que muda é até onde a voz vai. */
const RANGE_STEPS: readonly WarmupStep[] = [
  step('lip-trill', 90),
  step('siren', 90),
  step('light-high', 90),
  step('low-descent', 90),
];
/** Meio tom além do teto provisório por nível, até dois tons. */
const rangeLevel = (stretch: number): TrackLevel => ({ steps: RANGE_STEPS, stretch });

type Levels = readonly [TrackLevel, ...TrackLevel[]];

const LEVELS: Readonly<Record<VocalTrack, Levels>> = {
  range: [rangeLevel(0), rangeLevel(1), rangeLevel(2), rangeLevel(3), rangeLevel(4)],
  tuning: [
    level(step('lip-trill', 60), step('find-note', 90), step('steps', 120)),
    level(step('lip-trill', 60), step('thirds', 120), step('echo', 120)),
    level(step('lip-trill', 60), step('echo', 120), step('leaps', 120)),
  ],
  steady: [
    level(step('breathing', 60), step('lip-trill', 60), step('straight-tone', 120)),
    level(step('breathing', 60), step('straight-tone', 90), step('swell', 120)),
    level(step('breathing', 60), step('swell', 90), step('long-tone', 150)),
  ],
  vibrato: [
    level(step('lip-trill', 60), step('straight-tone', 90), step('slow-wave', 120)),
    level(step('lip-trill', 60), step('slow-wave', 90), step('rising-wave', 120)),
    level(step('lip-trill', 60), step('rising-wave', 120), step('free-vibrato', 120)),
  ],
  registers: [
    level(step('lip-trill', 60), step('siren', 90), step('head-descent', 90)),
    level(step('lip-trill', 60), step('head-descent', 90), step('light-high', 120)),
    level(step('lip-trill', 60), step('passage', 150), step('head-descent', 90)),
  ],
  psalm: [
    level(step('breathing', 60), step('articulation', 90), step('recitation', 120)),
    level(step('breathing', 60), step('recitation', 90), step('long-recitation', 120)),
    level(step('breathing', 60), step('long-recitation', 120), step('melisma', 120)),
  ],
};

export const isVocalTrack = (id: string): id is VocalTrack =>
  (VOCAL_TRACKS as readonly string[]).includes(id);

export const levelsOf = (track: VocalTrack): readonly TrackLevel[] => LEVELS[track];

/** O nível pedido ou, se ele não existe, o mais próximo. */
export function levelOf(track: VocalTrack, index: number): TrackLevel {
  const levels = LEVELS[track];
  return levels[Math.min(Math.max(index, 0), levels.length - 1)] ?? levels[0];
}

export const trackSeconds = (track: VocalTrack, index: number) =>
  stepsSeconds(levelOf(track, index).steps);
