import type { ChordDiagram } from '@missa/chords';
import { fretboardGrid, type FretboardGrid } from './fretboard-grid';

/** Medidas em unidades do SVG; cada app escolhe o tamanho na tela. */
const TOP = 4;
const MARKER_GAP = 10;
const BOTTOM = 6;
const DOT_RADIUS = 5;
const BARRE_HEIGHT = 7;

export interface ChordDiagramLayout extends Pick<
  FretboardGrid,
  'width' | 'strings' | 'frets' | 'baseFretLabel'
> {
  readonly height: number;
  readonly barre: {
    readonly x1: number;
    readonly x2: number;
    readonly y: number;
    readonly height: number;
  } | null;
  readonly dots: readonly {
    readonly cx: number;
    readonly cy: number;
    readonly r: number;
    readonly finger: number;
  }[];
  /** Linha de baixo: × abafada, ● baixo, ○ as demais que soam. */
  readonly markers: readonly {
    readonly x: number;
    readonly y: number;
    readonly kind: 'muted' | 'bass' | 'sounding';
  }[];
}

/** Posição de cada elemento do desenho, igual na web e no app. */
export function chordDiagramLayout(diagram: ChordDiagram): ChordDiagramLayout {
  const { bottom, stringX, fretCenter, ...grid } = fretboardGrid({
    stringCount: diagram.strings.length,
    baseFret: diagram.baseFret,
    top: TOP,
  });
  const markerY = bottom + MARKER_GAP;
  const bassIndex = diagram.strings.findIndex((string) => string.kind !== 'muted');
  const { barre } = diagram;

  return {
    ...grid,
    height: markerY + BOTTOM,
    barre: barre && {
      x1: stringX(barre.fromString),
      x2: stringX(barre.toString),
      y: fretCenter(barre.fret),
      height: BARRE_HEIGHT,
    },
    dots: diagram.strings.flatMap((string, index) => {
      if (string.kind !== 'fretted') return [];
      const underBarre =
        barre !== null &&
        string.fret === barre.fret &&
        index >= barre.fromString &&
        index <= barre.toString;
      if (underBarre) return [];
      return [
        { cx: stringX(index), cy: fretCenter(string.fret), r: DOT_RADIUS, finger: string.finger },
      ];
    }),
    markers: diagram.strings.map((string, index) => ({
      x: stringX(index),
      y: markerY,
      kind: string.kind === 'muted' ? 'muted' : index === bassIndex ? 'bass' : 'sounding',
    })),
  };
}
