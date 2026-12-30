import { DIAGRAM_FRETS } from '@missa/chords';

/** Medidas em unidades do SVG; cada app escolhe o tamanho na tela. */
const STRING_GAP = 12;
const FRET_GAP = 15;
/** Espaço à esquerda para o número da casa inicial. */
const LEFT = 14;
const RIGHT = 6;

/** O braço desenhado: cordas, casas e o número da casa inicial. */
export interface FretboardGrid {
  readonly width: number;
  /** Fim das cordas, abaixo da última casa. */
  readonly bottom: number;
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
  readonly stringX: (index: number) => number;
  /** Meio da casa, onde o dedo pousa. */
  readonly fretCenter: (fret: number) => number;
}

export function fretboardGrid(options: {
  readonly stringCount: number;
  readonly baseFret: number;
  /** Espaço acima da primeira linha. */
  readonly top: number;
}): FretboardGrid {
  const { stringCount, baseFret, top } = options;
  const gridWidth = (stringCount - 1) * STRING_GAP;
  const bottom = top + DIAGRAM_FRETS * FRET_GAP;
  const stringX = (index: number) => LEFT + index * STRING_GAP;
  const fretCenter = (fret: number) => top + (fret - baseFret + 0.5) * FRET_GAP;
  return {
    width: LEFT + gridWidth + RIGHT,
    bottom,
    strings: Array.from({ length: stringCount }, (_, index) => ({
      x: stringX(index),
      y1: top,
      y2: bottom,
    })),
    frets: Array.from({ length: DIAGRAM_FRETS + 1 }, (_, line) => ({
      y: top + line * FRET_GAP,
      x1: LEFT,
      x2: LEFT + gridWidth,
      nut: line === 0 && baseFret === 1,
    })),
    baseFretLabel:
      baseFret === 1 ? null : { x: LEFT / 2, y: fretCenter(baseFret), text: String(baseFret) },
    stringX,
    fretCenter,
  };
}
