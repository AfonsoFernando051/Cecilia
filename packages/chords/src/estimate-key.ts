import { formatKey } from './key';
import { normalizePitchClass } from './note';
import type { Chord, MusicalKey, Song } from './types';

export interface KeyEstimate {
  readonly key: MusicalKey;
  /** `false` quando outro tom serve quase tão bem: só quem conhece a música decide. */
  readonly certain: boolean;
  /** Acordes com a fundamental fora da escala do tom: de passagem ou erro de digitação. */
  readonly outside: readonly string[];
}

interface Played {
  readonly text: string;
  readonly chord: Chord;
  readonly minor: boolean;
}

/** Graus da escala maior, com a qualidade do acorde que se forma em cada um. */
const MAJOR_DEGREES: ReadonlyMap<number, 'major' | 'minor'> = new Map([
  [0, 'major'],
  [2, 'minor'],
  [4, 'minor'],
  [5, 'major'],
  [7, 'major'],
  [9, 'minor'],
  [11, 'minor'],
]);
/** Terceiro grau da relativa maior: a dominante do tom menor costuma ser um acorde maior. */
const MINOR_DOMINANT = 4;
const RELATIVE_MAJOR_DISTANCE = 3;
const LAST_CHORD_WEIGHT = 0.25;
const FIRST_CHORD_WEIGHT = 0.15;
/** Diferença de pontos abaixo da qual os dois melhores tons são equivalentes. */
const CLEAR_MARGIN = 0.15;

/** Menor, diminuto ou meio diminuto; `maj7` não é menor. */
const MINOR_SUFFIX = /^(?:m(?!aj)|dim|°|º|ø)/;
const DOMINANT_SUFFIX = /^7(?!M)/;

function playedChords(song: Song): Played[] {
  return song.sections.flatMap(({ lines }) =>
    lines.flatMap((line) =>
      line.kind === 'lyrics'
        ? line.segments.flatMap(({ chord }) =>
            chord?.kind === 'chord'
              ? [
                  {
                    text: chord.text,
                    chord: chord.chord,
                    minor: MINOR_SUFFIX.test(chord.chord.suffix),
                  },
                ]
              : [],
          )
        : [],
    ),
  );
}

const keyOf = ({ chord, minor }: Played): MusicalKey => ({
  tonic: chord.root,
  mode: minor ? 'minor' : 'major',
});

const sameKey = (a: MusicalKey, b: MusicalKey) => a.tonic === b.tonic && a.mode === b.mode;

/** Distância da fundamental até a tônica da escala maior que o tom usa. */
function degreeOf({ chord }: Played, key: MusicalKey): number {
  const major = key.mode === 'minor' ? key.tonic + RELATIVE_MAJOR_DISTANCE : key.tonic;
  return normalizePitchClass(chord.root - major);
}

function belongs(played: Played, key: MusicalKey): boolean {
  const degree = degreeOf(played, key);
  const quality = played.minor ? 'minor' : 'major';
  return (
    MAJOR_DEGREES.get(degree) === quality || (key.mode === 'minor' && degree === MINOR_DOMINANT)
  );
}

function scoreOf(key: MusicalKey, chords: readonly Played[], candidates: readonly Played[]) {
  const fitting = chords.filter((played) => belongs(played, key)).length / chords.length;
  const [first] = candidates;
  const last = candidates.at(-1);
  return (
    fitting +
    (last && sameKey(keyOf(last), key) ? LAST_CHORD_WEIGHT : 0) +
    (first && sameKey(keyOf(first), key) ? FIRST_CHORD_WEIGHT : 0)
  );
}

/**
 * Deduz o tom pelos acordes, para a cifra que não o diz. O candidato é um acorde da própria
 * música, e pesa mais o que a termina ou começa. A dominante com sétima pede resolução e só
 * concorre quando não há outro acorde. `null` sem acordes.
 */
export function estimateKey(song: Song): KeyEstimate | null {
  const chords = playedChords(song);
  const resting = chords.filter(({ chord }) => !DOMINANT_SUFFIX.test(chord.suffix));
  const candidates = resting.length > 0 ? resting : chords;
  const keys = new Map(candidates.map((played) => [formatKey(keyOf(played)), keyOf(played)]));
  const ranked = [...keys.values()]
    .map((key) => ({ key, score: scoreOf(key, chords, candidates) }))
    .sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  if (!best) return null;
  const outside = chords.filter((played) => !MAJOR_DEGREES.has(degreeOf(played, best.key)));
  return {
    key: best.key,
    certain: !second || best.score - second.score >= CLEAR_MARGIN,
    outside: [...new Set(outside.map(({ text }) => text))],
  };
}
