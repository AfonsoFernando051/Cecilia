/** O que fazer com o ar; `free` é respirar à vontade, quando não cabe mais um ciclo inteiro. */
export type BreathPart = 'in' | 'hold' | 'out' | 'free';

/** A fase da respiração e o tempo dela que corre agora, a partir de 1. */
export interface BreathCue {
  readonly part: BreathPart;
  readonly count: number;
}

/** O ciclo do exercício, com um tempo por segundo: inspirar em 4, segurar 4 e soltar em 8. */
const CYCLE = [
  { part: 'in', beats: 4 },
  { part: 'hold', beats: 4 },
  { part: 'out', beats: 8 },
] as const;
const CYCLE_SECONDS = CYCLE.reduce((sum, { beats }) => sum + beats, 0);

/** Onde a respiração está depois de `elapsed` segundos de um passo de `total`. */
export function breathAt(elapsed: number, total: number): BreathCue {
  const wholeCycles = Math.floor(total / CYCLE_SECONDS) * CYCLE_SECONDS;
  if (elapsed >= wholeCycles) return { part: 'free', count: elapsed - wholeCycles + 1 };
  let inCycle = elapsed % CYCLE_SECONDS;
  for (const { part, beats } of CYCLE) {
    if (inCycle < beats) return { part, count: inCycle + 1 };
    inCycle -= beats;
  }
  return { part: 'free', count: 1 };
}
