import { parseChord } from '../chord';
import type { Chord } from '../types';
import { chordTones, type ChordTones } from './chord-tones';
import { MUTED, fretOf, readFrets, type Frets } from './fretboard';

/**
 * Formas abertas de referência nos tons em que a forma móvel não é a usual.
 * As de Mi e Lá saem das formas móveis na casa zero.
 */
const OPEN_SHAPES: readonly (readonly [symbol: string, frets: string])[] = [
  ['C', 'x32010'],
  ['C7', 'x32310'],
  ['C7M', 'x32000'],
  ['C6', 'x32210'],
  ['Csus4', 'x33011'],
  ['Cadd9', 'x32030'],
  ['D', 'xx0232'],
  ['Dm', 'xx0231'],
  ['D7', 'xx0212'],
  ['Dm7', 'xx0211'],
  ['D7M', 'xx0222'],
  ['D6', 'xx0202'],
  ['Dm6', 'xx0201'],
  ['Dsus4', 'xx0233'],
  ['Dsus2', 'xx0230'],
  ['G', '320003'],
  ['G7', '320001'],
  ['G7M', '320002'],
  ['G6', '320000'],
  ['B7', 'x21202'],
];

/** Formas móveis com a raiz na corda indicada (0 = Mi grave, 1 = Lá), escritas na casa zero. */
interface MovableShape {
  readonly suffix: string;
  readonly rootString: 0 | 1;
  readonly frets: string;
}

const MOVABLE_SHAPES: readonly MovableShape[] = [
  { suffix: '', rootString: 0, frets: '022100' },
  { suffix: 'm', rootString: 0, frets: '022000' },
  { suffix: '7', rootString: 0, frets: '020100' },
  { suffix: 'm7', rootString: 0, frets: '020000' },
  { suffix: '7M', rootString: 0, frets: '021100' },
  { suffix: 'sus4', rootString: 0, frets: '022200' },
  { suffix: '7sus4', rootString: 0, frets: '020200' },
  { suffix: '', rootString: 1, frets: 'x02220' },
  { suffix: 'm', rootString: 1, frets: 'x02210' },
  { suffix: '7', rootString: 1, frets: 'x02020' },
  { suffix: 'm7', rootString: 1, frets: 'x02010' },
  { suffix: '7M', rootString: 1, frets: 'x02120' },
  { suffix: 'sus4', rootString: 1, frets: 'x02230' },
  { suffix: 'sus2', rootString: 1, frets: 'x02200' },
  { suffix: '7sus4', rootString: 1, frets: 'x02030' },
  { suffix: '6', rootString: 1, frets: 'x02222' },
  { suffix: 'm6', rootString: 1, frets: 'x02212' },
  { suffix: 'm7(b5)', rootString: 1, frets: 'x0101x' },
];

/** Mesma qualidade escrita de jeitos diferentes (7M, maj7) tem a mesma assinatura. */
function signature(tones: ChordTones): string {
  const sorted = (values: readonly number[]) => [...values].sort((a, b) => a - b).join(',');
  return `${sorted(tones.required)}|${sorted(tones.optional)}`;
}

function signatureOf(suffix: string): string {
  const tones = chordTones(suffix);
  if (!tones) throw new Error(`forma de referência com sufixo ilegível: ${suffix}`);
  return signature(tones);
}

const openShapes = new Map(
  OPEN_SHAPES.map(([symbol, frets]) => {
    const chord = parseChord(symbol);
    if (!chord) throw new Error(`forma de referência com acorde ilegível: ${symbol}`);
    return [`${chord.root}|${signatureOf(chord.suffix)}`, readFrets(frets)] as const;
  }),
);

const movableShapes = MOVABLE_SHAPES.map((shape) => ({
  signature: signatureOf(shape.suffix),
  rootString: shape.rootString,
  frets: readFrets(shape.frets),
}));

/**
 * Forma de referência do acorde sem baixo invertido: a aberta, se houver; senão a móvel
 * mais perto do nut. `null` quando a qualidade não tem forma de referência.
 */
export function knownShape(chord: Chord, tones: ChordTones): Frets | null {
  if (chord.bass !== null && chord.bass !== chord.root) return null;
  const quality = signature(tones);
  const open = openShapes.get(`${chord.root}|${quality}`);
  if (open) return open;
  const placed = movableShapes
    .filter((shape) => shape.signature === quality)
    .map((shape) => {
      const fret = fretOf(shape.rootString, chord.root);
      return { fret, frets: shape.frets.map((value) => (value === MUTED ? MUTED : value + fret)) };
    })
    .sort((a, b) => a.fret - b.fret);
  return placed[0]?.frets ?? null;
}
