import { normalizePitchClass } from '../note';
import type { Chord } from '../types';
import { chordTones, type ChordTones } from './chord-tones';
import { fingerFor, type Barre, type Finger, type Fingering } from './fingering';
import { MUTED, OPEN, coversFrets, frettedFrets, type Frets } from './fretboard';
import { knownShape } from './known-shapes';
import { mostNatural, searchVoicingsByPosition, type Voicing } from './voicing-search';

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

/** Acima deste custo a forma é possível, mas difícil demais para sugerir. */
const HIGHEST_SUGGESTED_COST = 10.5;

const cache = new Map<string, readonly ChordDiagram[]>();

/**
 * Formas do acorde no violão, uma por posição da mão. A primeira é a de referência (aberta ou
 * com pestana) quando a qualidade é comum; senão, a mais natural encontrada. As outras seguem
 * do nut para o corpo. Vazio quando não sabe ler o acorde ou nenhuma forma tocável existe:
 * melhor sem desenho do que um desenho errado.
 */
export function chordShapes(chord: Chord): readonly ChordDiagram[] {
  const key = `${chord.root}|${chord.suffix}|${chord.bass ?? ''}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const shapes = findShapes(chord).map(({ frets, fingering }) => toDiagram(frets, fingering));
  cache.set(key, shapes);
  return shapes;
}

/** Identidade da forma, como "x-3-2-0-1-0": não muda se o catálogo de formas crescer. */
export function shapeId({ strings }: ChordDiagram): string {
  return strings
    .map((string) => {
      if (string.kind === 'muted') return 'x';
      return string.kind === 'open' ? OPEN : string.fret;
    })
    .join('-');
}

function findShapes(chord: Chord): readonly Voicing[] {
  const tones = chordTones(chord.suffix);
  if (!tones) return [];
  const pitch = (offset: number) => normalizePitchClass(chord.root + offset);
  const voicings = searchVoicingsByPosition({
    bass: chord.bass ?? chord.root,
    required: new Set(tones.required.map(pitch)),
    optional: new Set(tones.optional.map(pitch)),
  });
  const first = referenceVoicing(chord, tones) ?? mostNatural(voicings);
  if (!first) return [];
  return voicings
    .filter(({ cost }) => cost <= HIGHEST_SUGGESTED_COST)
    .reduce<readonly Voicing[]>(
      (shapes, voicing) =>
        shapes.some((shape) => coversFrets(shape.frets, voicing.frets))
          ? shapes
          : [...shapes, voicing],
      [first],
    );
}

function referenceVoicing(chord: Chord, tones: ChordTones): Voicing | null {
  const frets = knownShape(chord, tones);
  const fingering = frets && fingerFor(frets);
  return frets && fingering ? { frets, fingering } : null;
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
