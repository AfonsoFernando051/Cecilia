import { median } from './median';
import type { VoiceReading } from './voice-reader';

export type Extreme = 'lowest' | 'highest';

export interface ExtremeReading {
  /** A nota que a pessoa segura agora, em MIDI; nula quando não segura nenhuma. */
  readonly current: number | null;
  /** A mais grave ou a mais aguda que ela segurou até aqui. */
  readonly extreme: number | null;
}

/** Leituras de meio segundo: o bastante para dizer que a nota foi segurada, e não só tocada. */
const HELD_READINGS = 25;
const MIN_HEARD_SHARE = 0.8;
/** Um vibrato largo cabe; um deslize, não. */
const MAX_DRIFT = 0.6;

const averageOf = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** A nota segurada nas últimas leituras: a altura do começo e a do fim têm de ser a mesma. */
function heldNote(recent: readonly VoiceReading[]): number | null {
  if (recent.length < HELD_READINGS) return null;
  const heard = recent.flatMap(({ pitch }) => (pitch === null ? [] : [pitch]));
  const center = median(heard);
  if (center === null || heard.length < MIN_HEARD_SHARE * recent.length) return null;
  const half = Math.floor(heard.length / 2);
  const drift = averageOf(heard.slice(half)) - averageOf(heard.slice(0, half));
  const strays = heard.filter((pitch) => Math.abs(pitch - center) > 1.5).length;
  return Math.abs(drift) <= MAX_DRIFT && strays === 0 ? Math.round(center) : null;
}

/**
 * Acompanha a voz de quem procura a própria extensão e guarda a nota extrema que ela segurou. Só
 * as alturas do último meio segundo ficam em memória.
 */
export function createExtremeFinder(side: Extreme) {
  let recent: readonly VoiceReading[] = [];
  let extreme: number | null = null;

  return {
    push(readings: readonly VoiceReading[]): ExtremeReading {
      let current = heldNote(recent);
      for (const reading of readings) {
        recent = [...recent, reading].slice(-HELD_READINGS);
        current = heldNote(recent);
        if (current === null) continue;
        const further =
          extreme === null || (side === 'lowest' ? current < extreme : current > extreme);
        if (further) extreme = current;
      }
      return { current, extreme };
    },
  };
}
export type ExtremeFinder = ReturnType<typeof createExtremeFinder>;
