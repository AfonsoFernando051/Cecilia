import { DIAGRAM_FRETS, type ChordDiagram } from '@missa/chords';

/** Medidas em unidades do SVG; cada app escolhe o tamanho na tela. */
const STRING_GAP = 12;
const FRET_GAP = 15;
/** Espaço à esquerda para o número da casa inicial. */
const LEFT = 14;
const TOP = 4;
const RIGHT = 6;
const MARKER_GAP = 10;
const BOTTOM = 6;
const DOT_RADIUS = 5;
const BARRE_HEIGHT = 7;

export interface ChordDiagramLayout {
  readonly width: number;
  readonly height: number;
  /** Cordas verticais, da mais grave à mais aguda. */
  readonly strings: readonly { readonly x: number; readonly y1: number; readonly y2: number }[];
  /** Linhas das casas; a primeira é o nut quando o desenho começa na primeira casa. */
  readonly frets: readonly {
    readonly y: number;
    readonly x1: number;
    readonly x2: number;
    readonly nut: boolean;
  }[];
  readonly baseFretLabel: { readonly x: number; readonly y: number; readonly text: string } | null;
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
  const count = diagram.strings.length;
  const gridWidth = (count - 1) * STRING_GAP;
  const gridBottom = TOP + DIAGRAM_FRETS * FRET_GAP;
  const stringX = (index: number) => LEFT + index * STRING_GAP;
  const fretCenter = (fret: number) => TOP + (fret - diagram.baseFret + 0.5) * FRET_GAP;
  const markerY = gridBottom + MARKER_GAP;
  const bassIndex = diagram.strings.findIndex((string) => string.kind !== 'muted');
  const { barre } = diagram;

  return {
    width: LEFT + gridWidth + RIGHT,
    height: markerY + BOTTOM,
    strings: diagram.strings.map((_, index) => ({ x: stringX(index), y1: TOP, y2: gridBottom })),
    frets: Array.from({ length: DIAGRAM_FRETS + 1 }, (_, line) => ({
      y: TOP + line * FRET_GAP,
      x1: LEFT,
      x2: LEFT + gridWidth,
      nut: line === 0 && diagram.baseFret === 1,
    })),
    baseFretLabel:
      diagram.baseFret === 1
        ? null
        : { x: LEFT / 2, y: fretCenter(diagram.baseFret), text: String(diagram.baseFret) },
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
