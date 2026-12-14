import { normalizePitchClass } from '../note';
import type { Chord } from '../types';
import { chordTones } from './chord-tones';
import { fingerFor, type Barre, type Finger, type Fingering } from './fingering';
import { MUTED, OPEN, frettedFrets, type Frets } from './fretboard';
import { knownShape } from './known-shapes';
import { searchVoicing } from './voicing-search';

export type { Barre, Finger } from './fingering';

/** Uma corda do desenho; `fret` é a casa absoluta no braço. */
export type DiagramString =
  | { readonly kind: 'muted' }
  | { readonly kind: 'open' }
  | { readonly kind: 'fretted'; readonly fret: number; readonly finger: Finger };

/** Desenho de acorde no violão em afinação padrão. */
export interface ChordDiagram {
  /** Primeira casa mostrada; 1 quando o desenho começa no nut. */
  readonly baseFret: number;
  /** Seis cordas, da mais grave (Mi) à mais aguda (mi). */
  readonly strings: readonly DiagramString[];
  readonly barre: Barre | null;
}

/** Casas mostradas em cada desenho. */
export const DIAGRAM_FRETS = 5;

const cache = new Map<string, ChordDiagram | null>();

/**
 * Desenho do acorde no violão: a forma de referência (aberta ou com pestana) quando a
 * qualidade é comum; senão a forma mais natural encontrada. `null` quando não sabe ler o
 * acorde ou nenhuma forma tocável existe: melhor sem desenho do que um desenho errado.
 */
export function chordDiagram(chord: Chord): ChordDiagram | null {
  const key = `${chord.root}|${chord.suffix}|${chord.bass ?? ''}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const diagram = findDiagram(chord);
  cache.set(key, diagram);
  return diagram;
}

function findDiagram(chord: Chord): ChordDiagram | null {
  const tones = chordTones(chord.suffix);
  if (!tones) return null;
  const known = knownShape(chord, tones);
  const knownFingering = known && fingerFor(known);
  if (known && knownFingering) return toDiagram(known, knownFingering);
  const pitch = (offset: number) => normalizePitchClass(chord.root + offset);
  const voicing = searchVoicing({
    bass: chord.bass ?? chord.root,
    required: new Set(tones.required.map(pitch)),
    optional: new Set(tones.optional.map(pitch)),
  });
  return voicing && toDiagram(voicing.frets, voicing.fingering);
}

function toDiagram(frets: Frets, fingering: Fingering): ChordDiagram {
  const fretted = frettedFrets(frets);
  const highest = fretted.length === 0 ? 1 : Math.max(...fretted);
  const baseFret = highest <= DIAGRAM_FRETS ? 1 : Math.min(...fretted);
  const strings = frets.map((fret, index): DiagramString => {
    if (fret === MUTED) return { kind: 'muted' };
    if (fret === OPEN) return { kind: 'open' };
    return { kind: 'fretted', fret, finger: fingering.fingers[index] ?? 1 };
  });
  return { baseFret, strings, barre: fingering.barre };
}
