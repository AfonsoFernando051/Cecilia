import { bassDiagram, parseChord, type BassInstrument } from '@missa/chords';
import { describe, expect, it } from 'vitest';
import { bassDiagramLayout } from './bass-diagram-layout';

function layoutOf(symbol: string, instrument: BassInstrument = 'bass-4') {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(`acorde inválido no teste: ${symbol}`);
  return bassDiagramLayout(bassDiagram(chord, instrument));
}

describe('bassDiagramLayout', () => {
  it('desenha e nomeia as cordas do baixo escolhido', () => {
    expect(layoutOf('C').stringLabels.map((label) => label.text)).toEqual(['E', 'A', 'D', 'G']);
    expect(layoutOf('C', 'bass-5').stringLabels.map((label) => label.text)).toEqual([
      'B',
      'E',
      'A',
      'D',
      'G',
    ]);
  });

  it('põe cada nota no meio da casa, com o grau, e destaca a que o baixo toca', () => {
    const layout = layoutOf('C');
    const [, a] = layout.strings;
    const [, , second, third] = layout.frets;
    const played = layout.dots.filter((dot) => dot.played);

    expect(layout.dots.map((dot) => dot.degree)).toEqual([1, 3, 5, 8]);
    expect(played).toHaveLength(1);
    expect(played[0]).toMatchObject({
      degree: 1,
      cx: a?.x,
      cy: ((second?.y ?? 0) + (third?.y ?? 0)) / 2,
    });
  });

  it('mostra a corda solta acima do nut', () => {
    const layout = layoutOf('E');
    const root = layout.dots.find((dot) => dot.played);

    expect(root?.cy).toBeLessThan(layout.frets[0]?.y ?? 0);
  });

  it('indica a casa inicial mais acima no braço', () => {
    const layout = layoutOf('D');

    expect(layout.baseFretLabel?.text).toBe('3');
    expect(layout.frets.some((fret) => fret.nut)).toBe(false);
  });

  it('cabe inteiro na área declarada', () => {
    for (const symbol of ['E', 'D', 'C/E']) {
      const layout = layoutOf(symbol, 'bass-5');
      for (const dot of layout.dots) {
        expect(dot.cx - dot.r).toBeGreaterThanOrEqual(0);
        expect(dot.cx + dot.r).toBeLessThanOrEqual(layout.width);
        expect(dot.cy - dot.r).toBeGreaterThanOrEqual(0);
      }
      for (const label of layout.stringLabels) expect(label.y).toBeLessThan(layout.height);
    }
  });
});
