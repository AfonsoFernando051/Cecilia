import { noteName, TUNINGS, type BassDegree, type BassDiagram } from '@missa/chords';
import { fretboardGrid, type FretboardGrid } from './fretboard-grid';

/** Espaço para as cordas soltas acima do nut. */
const TOP = 16;
const OPEN_STRING_GAP = 9;
const LABEL_GAP = 9;
const BOTTOM = 6;
const DOT_RADIUS = 5.5;
const OCTAVE_NUMBER = /-?\d+$/;

export interface BassDiagramLayout extends Pick<
  FretboardGrid,
  'width' | 'strings' | 'frets' | 'baseFretLabel'
> {
  readonly height: number;
  readonly dots: readonly {
    readonly cx: number;
    readonly cy: number;
    readonly r: number;
    readonly degree: BassDegree;
    readonly played: boolean;
  }[];
  /** Nome de cada corda, embaixo. */
  readonly stringLabels: readonly {
    readonly x: number;
    readonly y: number;
    readonly text: string;
  }[];
}

/** Posição de cada elemento do desenho do baixo, igual na web e no app. */
export function bassDiagramLayout(diagram: BassDiagram): BassDiagramLayout {
  const tuning = TUNINGS[diagram.instrument].strings;
  const { bottom, stringX, fretCenter, ...grid } = fretboardGrid({
    stringCount: tuning.length,
    baseFret: diagram.baseFret,
    top: TOP,
  });
  const labelY = bottom + LABEL_GAP;
  return {
    ...grid,
    height: labelY + BOTTOM,
    dots: diagram.notes.map((note) => ({
      cx: stringX(note.string),
      cy: note.fret === 0 ? TOP - OPEN_STRING_GAP : fretCenter(note.fret),
      r: DOT_RADIUS,
      degree: note.degree,
      played: note.played,
    })),
    stringLabels: tuning.map((midi, index) => ({
      x: stringX(index),
      y: labelY,
      text: noteName(midi).replace(OCTAVE_NUMBER, ''),
    })),
  };
}
