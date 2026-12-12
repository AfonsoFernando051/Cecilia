import { centsBetween, describePitch, frequencyOfNote } from './pitch';
import { TUNINGS } from './tunings';
import type { TuningId } from './tunings';

export type TunerMode =
  | { readonly kind: 'chromatic' }
  | {
      readonly kind: 'instrument';
      readonly tuning: TuningId;
      /** Corda fixada pela pessoa, pela posição em `Tuning.strings`; `null` reconhece sozinho. */
      readonly lockedString: number | null;
    };

/** A nota contra a qual o desvio é medido e, no modo por instrumento, a corda dela. */
export interface TunerTarget {
  readonly note: number;
  readonly string: number | null;
}

/** No cromático, a nota só troca depois de 60 cents, embora a fronteira seja 50 (ADR-033). */
const NOTE_SWITCH_CENTS = 60;
/** A corda-alvo só troca quando outra está ao menos 50 cents mais perto. */
const STRING_SWITCH_CENTS = 50;

function distance(frequency: number, note: number, referenceA4: number): number {
  return Math.abs(centsBetween(frequency, frequencyOfNote(note, referenceA4)));
}

function chromaticTarget(
  frequency: number,
  previous: TunerTarget | null,
  referenceA4: number,
): TunerTarget {
  if (previous && distance(frequency, previous.note, referenceA4) <= NOTE_SWITCH_CENTS) {
    return previous;
  }
  return { note: describePitch(frequency, referenceA4).midi, string: null };
}

/** A corda mais perto da frequência; no empate, a primeira. */
function nearestString(
  frequency: number,
  strings: readonly number[],
  referenceA4: number,
): { readonly note: number; readonly string: number } {
  return strings
    .map((note, string) => ({ note, string, distance: distance(frequency, note, referenceA4) }))
    .reduce((nearest, item) => (item.distance < nearest.distance ? item : nearest));
}

function stringTarget(
  frequency: number,
  previous: TunerTarget | null,
  mode: Extract<TunerMode, { kind: 'instrument' }>,
  referenceA4: number,
): TunerTarget {
  const strings = TUNINGS[mode.tuning].strings;
  const locked = mode.lockedString === null ? undefined : strings[mode.lockedString];
  if (locked !== undefined) return { note: locked, string: mode.lockedString };

  const nearest = nearestString(frequency, strings, referenceA4);
  const candidate = { note: nearest.note, string: nearest.string };
  const keptString = previous?.string ?? null;
  const kept = keptString === null ? undefined : strings[keptString];
  if (kept === undefined) return candidate;
  const gain =
    distance(frequency, kept, referenceA4) - distance(frequency, candidate.note, referenceA4);
  return gain >= STRING_SWITCH_CENTS ? candidate : { note: kept, string: keptString };
}

/** Escolhe a nota ou a corda-alvo, com histerese em relação à anterior. */
export function chooseTarget(
  frequency: number,
  previous: TunerTarget | null,
  { mode, referenceA4 }: { readonly mode: TunerMode; readonly referenceA4: number },
): TunerTarget {
  return mode.kind === 'chromatic'
    ? chromaticTarget(frequency, previous, referenceA4)
    : stringTarget(frequency, previous, mode, referenceA4);
}
