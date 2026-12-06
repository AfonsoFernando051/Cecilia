import { describe, expect, it } from 'vitest';
import { layoutTextRuns, type TextRun } from './layout-text-runs';

/** Fonte monoespaçada de 10 pt: cada caractere ocupa 6 pt. */
const CHAR = 6;
const FONT = 10;
const LINE = 12;
const MARGIN = 72;

/** Trecho em fonte monoespaçada começando na coluna e na linha indicadas. */
function mono(text: string, column: number, line: number, page = 1): TextRun {
  return {
    text,
    page,
    x: MARGIN + column * CHAR,
    y: MARGIN + line * LINE,
    width: text.length * CHAR,
    fontSize: FONT,
  };
}

describe('layoutTextRuns', () => {
  it('places the runs of a line at the columns given by their position', () => {
    const text = layoutTextRuns([
      mono('G', 0, 0),
      mono('D', 15, 0),
      mono('Luz que brilha no caminho', 0, 1),
    ]);

    expect(text).toBe('G              D\nLuz que brilha no caminho');
  });

  it('orders lines from the top and runs from the left, accepting a slightly shifted baseline', () => {
    const shifted = { ...mono('D', 4, 0), y: MARGIN + 1.5 };

    const text = layoutTextRuns([mono('Luz do dia', 0, 1), shifted, mono('G', 0, 0)]);

    expect(text).toBe('G   D\nLuz do dia');
  });

  it('leaves a blank line where the gap between lines is larger than usual', () => {
    const text = layoutTextRuns([
      mono('Luz do dia', 0, 0),
      mono('Paz na terra', 0, 1),
      mono('Canto novo', 0, 3),
      mono('Fim', 0, 4),
    ]);

    expect(text).toBe('Luz do dia\nPaz na terra\n\nCanto novo\nFim');
  });

  it('separates pages with a blank line, each one with its own left margin', () => {
    const secondPage = { ...mono('Paz na terra', 0, 0, 2), x: MARGIN + 30 };

    const text = layoutTextRuns([secondPage, mono('Luz do dia', 2, 0)]);

    expect(text).toBe('Luz do dia\n\nPaz na terra');
  });

  describe('proportional fonts', () => {
    /** Trecho na linha indicada, com largura média de caractere própria. */
    function run(text: string, x: number, line: number, characterWidth: number): TextRun {
      return {
        text,
        page: 1,
        x: MARGIN + x,
        y: MARGIN + line * LINE,
        width: text.length * characterWidth,
        fontSize: FONT,
      };
    }

    it('keeps a space between runs apart from each other even when their columns touch', () => {
      const text = layoutTextRuns([run('Luz', 0, 0, 5), run('do', 17, 0, 5)]);

      expect(text).toBe('Luz do');
    });

    it('joins pieces of a word drawn as separate runs', () => {
      const text = layoutTextRuns([run('Lu', 0, 0, 5), run('z', 10, 0, 5)]);

      expect(text).toBe('Luz');
    });

    it('places parts of a run aligned with spaces by their position, not by the spaces', () => {
      // Os espaços da linha de acordes têm metade da largura das letras: o D está a
      // 45 pt da margem, sobre "brilha", e não sobre a 15ª letra.
      const text = layoutTextRuns([
        run('G              D', 0, 0, 3),
        run('Luz que brilha no caminho', 0, 1, 6),
      ]);

      expect(text).toBe('G       D\nLuz que brilha no caminho');
    });
  });

  describe('malformed PDFs', () => {
    it('still lays out the text when the runs have no width', () => {
      const runs = [mono('G', 0, 0), mono('D', 4, 0), mono('Luz do dia', 0, 1)].map((run) => ({
        ...run,
        width: 0,
      }));

      expect(layoutTextRuns(runs).split('\n')).toEqual([
        expect.stringMatching(/^G +D$/),
        'Luz do dia',
      ]);
    });

    it('keeps a run placed far beyond the page at a bounded column', () => {
      const text = layoutTextRuns([mono('Luz', 0, 0), { ...mono('dia', 0, 0), x: 1e9 }]);

      expect(text.startsWith('Luz ')).toBe(true);
      expect(text.endsWith('dia')).toBe(true);
      expect(text.length).toBeLessThanOrEqual(200);
    });
  });

  it('ignores runs made only of spaces', () => {
    expect(layoutTextRuns([mono('   ', 0, 0), mono('Luz', 0, 1)])).toBe('Luz');
  });

  it('returns an empty text when there are no runs', () => {
    expect(layoutTextRuns([])).toBe('');
  });
});
