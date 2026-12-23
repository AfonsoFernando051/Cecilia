import { chordDiagram, parseChord, type ChordDiagram } from '@missa/chords';
import { describe, expect, it } from 'vitest';
import { chordDiagramLayout } from './chord-diagram-layout';

function diagramOf(symbol: string): ChordDiagram {
  const chord = parseChord(symbol);
  const diagram = chord && chordDiagram(chord);
  if (!diagram) throw new Error(`sem desenho para ${symbol}`);
  return diagram;
}

describe('chordDiagramLayout', () => {
  it('desenha seis cordas e as linhas de cinco casas', () => {
    const layout = chordDiagramLayout(diagramOf('C'));

    expect(layout.strings).toHaveLength(6);
    expect(layout.frets).toHaveLength(6);
  });

  it('engrossa o nut quando o desenho começa na primeira casa', () => {
    const layout = chordDiagramLayout(diagramOf('C'));

    expect(layout.frets[0]?.nut).toBe(true);
    expect(layout.frets.slice(1).every((fret) => !fret.nut)).toBe(true);
    expect(layout.baseFretLabel).toBeNull();
  });

  it('indica a casa inicial e não desenha nut mais acima no braço', () => {
    const layout = chordDiagramLayout(diagramOf('C#m'));

    expect(layout.frets.some((fret) => fret.nut)).toBe(false);
    expect(layout.baseFretLabel?.text).toBe('4');
  });

  it('põe cada dedo no meio da casa, na corda certa, com o número do dedo', () => {
    const layout = chordDiagramLayout(diagramOf('C'));
    const [low, , , , high] = layout.strings;
    const [first, second] = layout.frets;
    if (!low || !high || !first || !second) throw new Error('layout incompleto');

    const indexFinger = layout.dots.find((dot) => dot.finger === 1);
    // C: indicador na casa 1 da corda 2 (quinta corda do desenho, da grave para a aguda)
    expect(indexFinger?.cx).toBe(high.x);
    expect(indexFinger?.cy).toBe((first.y + second.y) / 2);
  });

  it('desenha a pestana de ponta a ponta e não repete os dedos que ela cobre', () => {
    const layout = chordDiagramLayout(diagramOf('F'));
    const first = layout.strings[0];
    const last = layout.strings[5];
    if (!first || !last || !layout.barre) throw new Error('layout incompleto');

    expect(layout.barre.x1).toBe(first.x);
    expect(layout.barre.x2).toBe(last.x);
    expect(layout.dots.map((dot) => dot.finger).sort()).toEqual([2, 3, 4]);
  });

  it('marca embaixo as cordas abafadas, o baixo e as demais que soam', () => {
    const layout = chordDiagramLayout(diagramOf('C'));

    expect(layout.markers.map((marker) => marker.kind)).toEqual([
      'muted',
      'bass',
      'sounding',
      'sounding',
      'sounding',
      'sounding',
    ]);
  });

  it('cabe inteiro na área declarada', () => {
    const layout = chordDiagramLayout(diagramOf('C#m'));
    const xs = [
      ...layout.strings.map((s) => s.x),
      ...layout.markers.map((m) => m.x),
      layout.baseFretLabel?.x ?? 0,
    ];
    const ys = [...layout.frets.map((f) => f.y), ...layout.markers.map((m) => m.y)];

    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(layout.width);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(layout.height);
  });
});
