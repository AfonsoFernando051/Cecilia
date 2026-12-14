import { OPEN, MUTED, type Frets } from './fretboard';

export type Finger = 1 | 2 | 3 | 4;

/** Pestana do indicador, da corda mais grave à mais aguda que ela prende (índices das cordas). */
export interface Barre {
  readonly fret: number;
  readonly fromString: number;
  readonly toString: number;
}

export interface Fingering {
  readonly fingers: readonly (Finger | null)[];
  readonly barre: Barre | null;
}

const MAX_FINGERS = 4;

interface FrettedNote {
  readonly fret: number;
  readonly index: number;
}

function byFretThenString(a: FrettedNote, b: FrettedNote): number {
  return a.fret - b.fret || a.index - b.index;
}

/**
 * Dedos da forma: um por nota presa, do indicador na casa mais baixa ao mínimo; com mais
 * de quatro notas presas, o indicador faz pestana. `null` quando a mão não alcança.
 */
export function fingerFor(frets: Frets): Fingering | null {
  const fretted = frets.flatMap((fret, index) => (fret > OPEN ? [{ fret, index }] : []));
  if (fretted.length > MAX_FINGERS) return barreFingering(frets, fretted);
  const fingers: (Finger | null)[] = frets.map(() => null);
  [...fretted].sort(byFretThenString).forEach(({ index }, position) => {
    fingers[index] = (position + 1) as Finger;
  });
  return { fingers, barre: null };
}

function barreFingering(frets: Frets, fretted: readonly FrettedNote[]): Fingering | null {
  const barreFret = Math.min(...fretted.map(({ fret }) => fret));
  const onBarre = fretted.filter(({ fret }) => fret === barreFret).map(({ index }) => index);
  if (onBarre.length < 2) return null;
  const fromString = Math.min(...onBarre);
  const toString = Math.max(...onBarre);
  // A pestana prende todas as cordas entre as pontas: nenhuma delas pode soar solta ou abafada.
  for (let index = fromString; index <= toString; index++) {
    if ((frets[index] ?? MUTED) < barreFret) return null;
  }
  const others = fretted.filter(({ fret }) => fret > barreFret).sort(byFretThenString);
  if (others.length > MAX_FINGERS - 1) return null;
  const fingers = frets.map((fret): Finger | null => (fret === barreFret ? 1 : null));
  others.forEach(({ index }, position) => {
    fingers[index] = (position + 2) as Finger;
  });
  return { fingers, barre: { fret: barreFret, fromString, toString } };
}
