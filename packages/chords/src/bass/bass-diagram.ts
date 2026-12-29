import { DIAGRAM_FRETS } from '../diagram/chord-diagram';
import { chordTones } from '../diagram/chord-tones';
import { normalizePitchClass } from '../note';
import { TUNINGS, type TuningId } from '../tuner/tunings';
import type { Chord } from '../types';

export type BassInstrument = Extract<TuningId, 'bass-4' | 'bass-5'>;

/** Grau da nota no acorde: 1 é a tônica e 8, a oitava dela. */
export type BassDegree = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface BassNote {
  /** Corda, da mais grave (0) à mais aguda. */
  readonly string: number;
  /** Casa absoluta no braço; 0 é a corda solta. */
  readonly fret: number;
  readonly degree: BassDegree;
  /** A nota que o baixo toca: a tônica ou, em C/E, a que vem depois da barra. */
  readonly played: boolean;
}

/** Onde ficam, no braço do baixo, as notas que sustentam o acorde. */
export interface BassDiagram {
  readonly instrument: BassInstrument;
  /** Primeira casa mostrada; 1 quando o desenho começa no nut. */
  readonly baseFret: number;
  /** Da mais grave à mais aguda. */
  readonly notes: readonly BassNote[];
}

interface Tone {
  readonly offset: number;
  readonly degree: BassDegree;
}

interface Position {
  readonly string: number;
  readonly fret: number;
}

interface Placed extends Position, Tone {}

/** Região do braço: as casas da janela e, junto do nut, também as cordas soltas. */
interface Region {
  readonly baseFret: number;
  readonly notes: readonly Placed[];
}

const OCTAVE = 12;
const HIGHEST_BASE_FRET = 12;
const ROOT: Tone = { offset: 0, degree: 1 };
const OCTAVE_TONE: Tone = { offset: OCTAVE, degree: 8 };

/** Na falta da terça, a nota que a suspende. A ordem deixa a nona aumentada depois da terça maior. */
const THIRDS: readonly Tone[] = [
  { offset: 4, degree: 3 },
  { offset: 3, degree: 3 },
  { offset: 5, degree: 4 },
  { offset: 2, degree: 2 },
];
/** A justa primeiro: com ela, a diminuta e a aumentada são extensões. */
const FIFTHS: readonly Tone[] = [
  { offset: 7, degree: 5 },
  { offset: 6, degree: 5 },
  { offset: 8, degree: 5 },
];
/** Grau do baixo que não é nota do acorde, pela distância da tônica. */
const DEGREE_BY_OFFSET: readonly BassDegree[] = [1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7];

/**
 * Tônica, terça, quinta e oitava do acorde na região mais grave em que cabem na mão. Com baixo
 * invertido, a nota pedida entra na posição mais grave da região, e a oitava só se couber. O
 * sufixo que o app não sabe ler deixa só tônica e oitava: são certas em qualquer acorde.
 */
export function bassDiagram(chord: Chord, instrument: BassInstrument): BassDiagram {
  const { strings } = TUNINGS[instrument];
  const inverted = chord.bass !== null && chord.bass !== chord.root;
  const inner = innerTones(chord.suffix);
  const required = inverted ? inner : [...inner, OCTAVE_TONE];
  const { baseFret, notes } = lowestRegion(strings, chord.root, required);
  if (!inverted) return toDiagram(instrument, baseFret, notes, notes[0]);

  const octave = placeAll(strings, baseFret, midiOf(strings, notes[0]), [OCTAVE_TONE]) ?? [];
  const bass = lowestInRegion(strings, baseFret, chord.bass ?? chord.root);
  const offset = normalizePitchClass((chord.bass ?? chord.root) - chord.root);
  const all = [...notes, ...octave];
  const same = all.find((note) => samePlace(note, bass));
  const played = same ?? {
    ...bass,
    offset,
    degree: inner.find((tone) => tone.offset === offset)?.degree ?? DEGREE_BY_OFFSET[offset] ?? 1,
  };
  return toDiagram(instrument, baseFret, same ? all : [...all, played], played);
}

function innerTones(suffix: string): readonly Tone[] {
  const tones = chordTones(suffix);
  if (!tones) return [];
  const present = new Set([...tones.required, ...tones.optional]);
  const firstOf = (options: readonly Tone[]) => options.find(({ offset }) => present.has(offset));
  return [firstOf(THIRDS), firstOf(FIFTHS)].filter((tone): tone is Tone => tone !== undefined);
}

/** A primeira região, a partir do nut, com a tônica mais grave que deixa as outras à mão. */
function lowestRegion(strings: readonly number[], root: number, tones: readonly Tone[]): Region {
  for (let baseFret = 1; baseFret <= HIGHEST_BASE_FRET; baseFret += 1) {
    for (const place of placesOf(strings, baseFret, root)) {
      const rest = placeAll(strings, baseFret, midiOf(strings, place), tones);
      if (rest) return { baseFret, notes: [{ ...place, ...ROOT }, ...rest] };
    }
  }
  throw new RangeError(`no bass region for pitch class ${root}`);
}

/** Uma posição para cada nota acima da tônica, ou `null` quando alguma fica fora da região. */
function placeAll(
  strings: readonly number[],
  baseFret: number,
  rootMidi: number,
  tones: readonly Tone[],
): Placed[] | null {
  const placed = tones.flatMap((tone) => {
    const place = regionPlaces(strings, baseFret).find(
      (candidate) => midiOf(strings, candidate) === rootMidi + tone.offset,
    );
    return place ? [{ ...place, ...tone }] : [];
  });
  return placed.length === tones.length ? placed : null;
}

/** Posições da região, da mais grave à mais aguda; na mesma altura, a casa mais baixa. */
function regionPlaces(strings: readonly number[], baseFret: number): Position[] {
  const window = Array.from({ length: DIAGRAM_FRETS }, (_, index) => baseFret + index);
  const frets = baseFret === 1 ? [0, ...window] : window;
  return strings
    .flatMap((_, string) => frets.map((fret) => ({ string, fret })))
    .sort((a, b) => midiOf(strings, a) - midiOf(strings, b) || a.fret - b.fret);
}

function placesOf(strings: readonly number[], baseFret: number, pitch: number): Position[] {
  return regionPlaces(strings, baseFret).filter(
    (place) => normalizePitchClass(midiOf(strings, place)) === normalizePitchClass(pitch),
  );
}

function lowestInRegion(strings: readonly number[], baseFret: number, pitch: number): Position {
  const [lowest] = placesOf(strings, baseFret, pitch);
  // Cinco casas em quatro cordas passam de uma oitava: toda nota está na região.
  if (!lowest) throw new RangeError(`pitch class ${pitch} outside the bass region`);
  return lowest;
}

function midiOf(strings: readonly number[], place: Position | undefined): number {
  return place ? (strings[place.string] ?? 0) + place.fret : 0;
}

const samePlace = (a: Position, b: Position) => a.string === b.string && a.fret === b.fret;

function toDiagram(
  instrument: BassInstrument,
  baseFret: number,
  notes: readonly Placed[],
  played: Placed | undefined,
): BassDiagram {
  const { strings } = TUNINGS[instrument];
  return {
    instrument,
    baseFret,
    notes: [...notes]
      .sort((a, b) => midiOf(strings, a) - midiOf(strings, b))
      .map((note) => ({
        string: note.string,
        fret: note.fret,
        degree: note.degree,
        played: note === played,
      })),
  };
}
