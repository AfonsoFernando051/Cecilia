import { describe, expect, it } from 'vitest';
import { toTextRuns, type PdfPageGeometry } from './pdf-text-runs';

const PAGE_HEIGHT = 842;

/** Página A4 sem rotação: o PDF mede y de baixo para cima; a tela, de cima para baixo. */
const page: PdfPageGeometry = {
  convertToViewportPoint: (x, y) => [x, PAGE_HEIGHT - y],
};

describe('toTextRuns', () => {
  it('measures the baseline from the top of the page and takes the font size', () => {
    const runs = toTextRuns(
      2,
      [{ str: 'Luz do dia', transform: [10, 0, 0, 12, 72, 770], width: 60 }],
      page,
    );

    expect(runs).toEqual([{ text: 'Luz do dia', page: 2, x: 72, y: 72, width: 60, fontSize: 12 }]);
  });

  it('skips items without text, such as marked content', () => {
    const runs = toTextRuns(1, [{ type: 'beginMarkedContent', id: 'm1' }], page);

    expect(runs).toEqual([]);
  });
});
