import { fingerFor, type Fingering } from './fingering';
import {
  MUTED,
  OPEN,
  STRING_COUNT,
  frettedFrets,
  pitchClassAt,
  soundingPitches,
  type Frets,
} from './fretboard';

/** Notas que a forma precisa tocar, já como classes de altura. */
export interface VoicingTarget {
  readonly bass: number;
  readonly required: ReadonlySet<number>;
  readonly optional: ReadonlySet<number>;
}

/** Casas que a mão alcança sem mudar de posição. */
const HAND_SPAN = 4;
/** Até aqui a forma ainda é desenhada a partir do nut, com cordas soltas. */
const NUT_FRETS = 5;
const HIGHEST_START_FRET = 9;
const MIN_SOUNDING_STRINGS = 3;
/** Até esta casa a mão ainda deixa cordas soltas soarem sem esforço. */
const OPEN_REACH_FRET = 3;

/** Pesos da escolha entre formas possíveis: o menor custo é a forma mais natural. */
const COST = {
  finger: 1,
  barre: 1.5,
  /** Cordas graves abafadas: comum, mas o acorde perde corpo. */
  mutedBassString: 1.5,
  /** Cordas agudas abafadas: raras nos desenhos de referência. */
  mutedTrebleString: 2.5,
  missingOptional: 0.8,
  positionFret: 0.3,
  stretch: 0.5,
  /** Corda solta com a mão esticada além da terceira casa. */
  openStringWithReach: 2.5,
} as const;

export interface Voicing {
  readonly frets: Frets;
  readonly fingering: Fingering;
}

/**
 * Procura a forma mais natural para acordes sem forma de referência (extensões, baixo
 * invertido): o baixo como nota mais grave, todas as notas obrigatórias e no máximo
 * quatro dedos e uma pestana.
 */
export function searchVoicing(target: VoicingTarget): Voicing | null {
  let best: (Voicing & { cost: number }) | null = null;
  for (const frets of candidates(target)) {
    const fingering = fingerFor(frets);
    if (!fingering) continue;
    const cost = costOf(frets, fingering, target);
    if (!best || cost < best.cost) best = { frets, fingering, cost };
  }
  return best && { frets: best.frets, fingering: best.fingering };
}

/** Cordas soando em sequência, dentro do alcance da mão, só com notas do acorde. */
function* candidates(target: VoicingTarget): Generator<Frets> {
  const allowed = new Set([...target.required, ...target.optional, target.bass]);
  for (let start = 1; start <= HIGHEST_START_FRET; start++) {
    const reach = Array.from({ length: HAND_SPAN }, (_, offset) => start + offset);
    const choices = start + HAND_SPAN - 1 <= NUT_FRETS ? [OPEN, ...reach] : reach;
    for (let low = 0; low <= STRING_COUNT - MIN_SOUNDING_STRINGS; low++) {
      for (let high = low + MIN_SOUNDING_STRINGS - 1; high < STRING_COUNT; high++) {
        yield* fill({ target, allowed, choices, start, low, high });
      }
    }
  }
}

interface FillInput {
  readonly target: VoicingTarget;
  readonly allowed: ReadonlySet<number>;
  readonly choices: readonly number[];
  readonly start: number;
  readonly low: number;
  readonly high: number;
}

function* fill(input: FillInput): Generator<Frets> {
  const { target, allowed, choices, start, low, high } = input;
  const current: number[] = Array.from({ length: STRING_COUNT }, () => MUTED);

  function* place(stringIndex: number): Generator<Frets> {
    if (stringIndex > high) {
      if (isComplete(current, target, start)) yield [...current];
      return;
    }
    for (const fret of choices) {
      const pitch = pitchClassAt(stringIndex, fret);
      if (stringIndex === low ? pitch !== target.bass : !allowed.has(pitch)) continue;
      current[stringIndex] = fret;
      yield* place(stringIndex + 1);
    }
    current[stringIndex] = MUTED;
  }

  yield* place(low);
}

function isComplete(frets: Frets, target: VoicingTarget, start: number): boolean {
  const fretted = frettedFrets(frets);
  // A mesma forma cabe em mais de uma posição: conta só na da casa mais baixa.
  const lowest = fretted.length === 0 ? 1 : Math.min(...fretted);
  if (lowest !== start || bassMutesOpenString(frets)) return false;
  const sounding = soundingPitches(frets);
  return [...target.required].every((pitch) => sounding.has(pitch));
}

/** O indicador deitado na primeira casa, segurando o baixo, abafa a corda solta logo acima. */
function bassMutesOpenString(frets: Frets): boolean {
  const bassIndex = frets.findIndex((fret) => fret !== MUTED);
  return frets[bassIndex] === 1 && frets[bassIndex + 1] === OPEN;
}

function costOf(frets: Frets, fingering: Fingering, target: VoicingTarget): number {
  const fretted = frettedFrets(frets);
  const lowest = fretted.length === 0 ? 1 : Math.min(...fretted);
  const highest = fretted.length === 0 ? 1 : Math.max(...fretted);
  const fingerCount = new Set(fingering.fingers.filter((finger) => finger !== null)).size;
  const mutedBass = frets.findIndex((fret) => fret !== MUTED);
  const mutedTreble = [...frets].reverse().findIndex((fret) => fret !== MUTED);
  const openStrings = frets.filter((fret) => fret === OPEN).length;
  const sounding = soundingPitches(frets);
  const missingOptional = [...target.optional].filter((pitch) => !sounding.has(pitch)).length;
  return (
    COST.finger * fingerCount +
    (fingering.barre ? COST.barre : 0) +
    COST.mutedBassString * mutedBass +
    COST.mutedTrebleString * mutedTreble +
    COST.missingOptional * missingOptional +
    COST.positionFret * (lowest - 1) +
    COST.stretch * (highest - lowest) +
    COST.openStringWithReach * openStrings * Math.max(0, highest - OPEN_REACH_FRET)
  );
}
