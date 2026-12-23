import {
  formatKey,
  openShapeCapos,
  parseKey,
  semitonesBetween,
  shapeKey,
  transposeKey,
} from '@missa/chords';
import type { MelodyRange } from '../catalog/melody';
import type { VocalSpan } from './span';

export interface MelodyFit {
  /** As notas que a pessoa canta neste tom, na oitava que serve à voz dela. */
  readonly lowest: number;
  readonly highest: number;
  /** Quantos semitons a melodia passa do conforto; zero quando cabe. */
  readonly outside: number;
}

export interface KeySuggestion extends MelodyFit {
  readonly key: string;
  /** A primeira casa em que o violão toca formas abertas; nula se não há até a 5ª. */
  readonly capo: number | null;
  readonly shape: string | null;
}

export interface SongForVoice {
  readonly originalKey: string;
  readonly melody: MelodyRange;
  readonly span: VocalSpan;
}

const OCTAVE = 12;
/** Homens e mulheres cantam a mesma melodia em oitavas diferentes. */
const OCTAVES = [-2, -1, 0, 1];
/** Do tom de hoje, meia oitava para cada lado. */
const DISTANCES = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6];
const MAX_SUGGESTIONS = 3;
/** Acima disso o braço fica curto para tocar. */
const HIGHEST_CAPO = 5;

const middleOf = ({ lowest, highest }: VocalSpan) => (lowest + highest) / 2;

function fitWithShift({ melody, span }: SongForVoice, shift: number): MelodyFit {
  const [first, ...others] = OCTAVES.map((octave) => {
    const lowest = melody.lowest + shift + octave * OCTAVE;
    const highest = melody.highest + shift + octave * OCTAVE;
    return {
      lowest,
      highest,
      outside: Math.max(0, span.lowest - lowest) + Math.max(0, highest - span.highest),
    };
  }) as [MelodyFit, ...MelodyFit[]];
  const offCenter = (fit: MelodyFit) => Math.abs(middleOf(fit) - middleOf(span));
  // Sem diferença no que sobra, a oitava mais perto do meio da voz.
  return others.reduce(
    (best, fit) =>
      fit.outside < best.outside ||
      (fit.outside === best.outside && offCenter(fit) < offCenter(best))
        ? fit
        : best,
    first,
  );
}

/** Como a melodia fica para a voz num tom; nulo se um dos tons não se reconhece. */
export function fitInKey(song: SongForVoice, key: string): MelodyFit | null {
  const original = parseKey(song.originalKey);
  const target = parseKey(key);
  return original && target ? fitWithShift(song, semitonesBetween(original, target)) : null;
}

function guitarFor(key: string): Pick<KeySuggestion, 'capo' | 'shape'> {
  const capo = openShapeCapos(key, HIGHEST_CAPO)[0] ?? null;
  return { capo, shape: capo === null ? null : shapeKey(key, capo) };
}

/**
 * Os tons em que a melodia cabe na voz, do mais perto do tom de hoje ao mais longe; se nenhum
 * serve, os que menos passam do conforto. É uma conta, feita no aparelho: a extensão da pessoa
 * não sai dele.
 */
export function suggestKeys({
  currentKey,
  ...song
}: SongForVoice & { readonly currentKey: string }): readonly KeySuggestion[] {
  const current = parseKey(currentKey);
  if (!current) return [];
  const candidates = DISTANCES.flatMap((distance) => {
    const key = formatKey(transposeKey(current, distance));
    const fit = fitInKey(song, key);
    return fit ? [{ key, ...fit }] : [];
  });
  const least = Math.min(...candidates.map(({ outside }) => outside));
  return candidates
    .filter(({ outside }) => outside === least)
    .slice(0, MAX_SUGGESTIONS)
    .map((candidate) => ({ ...candidate, ...guitarFor(candidate.key) }));
}
