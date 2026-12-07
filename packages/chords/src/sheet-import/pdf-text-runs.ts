import type { TextRun } from './layout-text-runs';

/** Conversão de coordenadas da página do pdf.js (`PageViewport`). */
export interface PdfPageGeometry {
  convertToViewportPoint(x: number, y: number): number[];
}

/** Item de texto do pdf.js (`TextItem`): só o que a importação usa. */
interface PdfTextItem {
  readonly str: string;
  readonly transform: readonly number[];
  readonly width: number;
}

function isTextItem(item: object): item is PdfTextItem {
  return 'str' in item && 'transform' in item && 'width' in item;
}

/**
 * Converte os itens de texto de uma página do pdf.js em trechos posicionados. A matriz
 * do item é [a, b, c, d, x, y]: (x, y) é a origem da linha de base e o comprimento de
 * (c, d) é a altura da fonte.
 */
export function toTextRuns(
  page: number,
  items: readonly object[],
  geometry: PdfPageGeometry,
): TextRun[] {
  return items.filter(isTextItem).map(({ str, transform, width }) => {
    const [, , c = 0, d = 0, originX = 0, originY = 0] = transform;
    const [x = originX, y = originY] = geometry.convertToViewportPoint(originX, originY);
    return { text: str, page, x, y, width, fontSize: Math.hypot(c, d) };
  });
}
