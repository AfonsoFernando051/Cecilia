import { describe, expect, it } from 'vitest';
import { parseChord } from '../chord';
import { chordDiagram, DIAGRAM_FRETS, type ChordDiagram } from './chord-diagram';
import { chordTones } from './chord-tones';

/** Cordas da mais grave à mais aguda: 'x' abafada, 0 solta, número = casa. */
function shape(symbol: string): string | null {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(`acorde inválido no teste: ${symbol}`);
  const diagram = chordDiagram(chord);
  if (!diagram) return null;
  return diagram.strings
    .map((string) => (string.kind === 'muted' ? 'x' : string.kind === 'open' ? '0' : string.fret))
    .join(' ');
}

function diagramOf(symbol: string): ChordDiagram {
  const chord = parseChord(symbol);
  const diagram = chord && chordDiagram(chord);
  if (!diagram) throw new Error(`sem desenho para ${symbol}`);
  return diagram;
}

describe('chordDiagram: formas abertas conhecidas', () => {
  it.each([
    ['C', 'x 3 2 0 1 0'],
    ['D', 'x x 0 2 3 2'],
    ['E', '0 2 2 1 0 0'],
    ['G', '3 2 0 0 0 3'],
    ['A', 'x 0 2 2 2 0'],
    ['Am', 'x 0 2 2 1 0'],
    ['Dm', 'x x 0 2 3 1'],
    ['Em', '0 2 2 0 0 0'],
    ['A7', 'x 0 2 0 2 0'],
    ['C7', 'x 3 2 3 1 0'],
    ['D7', 'x x 0 2 1 2'],
    ['E7', '0 2 0 1 0 0'],
    ['G7', '3 2 0 0 0 1'],
    ['B7', 'x 2 1 2 0 2'],
    ['Cmaj7', 'x 3 2 0 0 0'],
    ['Am7', 'x 0 2 0 1 0'],
    ['Em7', '0 2 0 0 0 0'],
    ['Dsus4', 'x x 0 2 3 3'],
  ])('%s', (symbol, expected) => {
    expect(shape(symbol)).toBe(expected);
  });
});

describe('chordDiagram: formas com pestana', () => {
  it.each([
    ['F', '1 3 3 2 1 1'],
    ['Bm', 'x 2 4 4 3 2'],
    ['Fm', '1 3 3 1 1 1'],
    ['Bb', 'x 1 3 3 3 1'],
    ['F#m', '2 4 4 2 2 2'],
  ])('%s', (symbol, expected) => {
    expect(shape(symbol)).toBe(expected);
  });

  it('marca a pestana do F de uma casa à outra ponta', () => {
    expect(diagramOf('F').barre).toEqual({ fret: 1, fromString: 0, toString: 5 });
  });

  it('não usa pestana em acorde que cabe nos quatro dedos', () => {
    expect(diagramOf('C').barre).toBeNull();
  });

  it('numera os dedos do C a partir do indicador na casa mais baixa', () => {
    const fingers = diagramOf('C').strings.map((s) => (s.kind === 'fretted' ? s.finger : null));
    expect(fingers).toEqual([null, 3, 2, null, 1, null]);
  });
});

describe('chordDiagram: posição no braço', () => {
  it('mostra o nut quando o acorde fica até a quinta casa', () => {
    expect(diagramOf('G').baseFret).toBe(1);
    expect(diagramOf('Bm').baseFret).toBe(1);
  });

  it('indica a primeira casa mostrada quando o acorde está mais acima', () => {
    const diagram = diagramOf('C#m');
    const frets = diagram.strings.flatMap((s) => (s.kind === 'fretted' ? [s.fret] : []));
    expect(diagram.baseFret).toBe(Math.min(...frets));
    expect(diagram.baseFret).toBeGreaterThan(1);
  });
});

describe('chordDiagram: baixo invertido', () => {
  it('toca o baixo indicado como nota mais grave', () => {
    // C/G: a nota mais grave é Sol
    expect(shape('C/G')).toBe('3 3 2 0 1 0');
  });

  it('abafa as cordas graves abaixo do baixo escolhido', () => {
    const diagram = diagramOf('D/F#');
    expect(diagram.strings[0]).toEqual({ kind: 'fretted', fret: 2, finger: expect.any(Number) });
  });
});

describe('chordDiagram: todo desenho é tocável e correto', () => {
  const OPEN_STRINGS = [4, 9, 2, 7, 11, 4];
  const roots = Array.from({ length: 12 }, (_, root) => root);
  const suffixes = [
    '',
    'm',
    '7',
    '7M',
    'm7',
    '6',
    'm6',
    '9',
    'm9',
    'sus4',
    'sus2',
    '7sus4',
    'dim',
    'dim7',
    'm7(b5)',
    'aug',
    'add9',
    '4(9)',
    '7(9)',
    '7(13)',
    '7(b9)',
    '7M(9)',
    '6/9',
  ];
  const pitchClass = (value: number) => ((value % 12) + 12) % 12;

  function check(chord: { root: number; suffix: string; bass: number | null }) {
    const label = `${chord.root}${chord.suffix}/${chord.bass ?? ''}`;
    const diagram = chordDiagram(chord);
    expect(diagram, label).not.toBeNull();
    if (!diagram) return;
    const sounding = diagram.strings.flatMap((string, index) =>
      string.kind === 'muted'
        ? []
        : [pitchClass((OPEN_STRINGS[index] ?? 0) + (string.kind === 'fretted' ? string.fret : 0))],
    );
    expect(sounding[0], `baixo de ${label}`).toBe(chord.bass ?? chord.root);
    for (const offset of chordTones(chord.suffix)?.required ?? []) {
      expect(sounding, `notas de ${label}`).toContain(pitchClass(chord.root + offset));
    }
    const fingers = new Set(
      diagram.strings.flatMap((string) => (string.kind === 'fretted' ? [string.finger] : [])),
    );
    expect(fingers.size, `dedos de ${label}`).toBeLessThanOrEqual(4);
    const fretted = diagram.strings.flatMap((s) => (s.kind === 'fretted' ? [s.fret] : []));
    if (fretted.length > 0) {
      expect(Math.max(...fretted) - diagram.baseFret, `casas de ${label}`).toBeLessThan(
        DIAGRAM_FRETS,
      );
    }
  }

  it.each(suffixes)('o sufixo %j em todas as 12 notas', (suffix) => {
    for (const root of roots) check({ root, suffix, bass: null });
  });

  it.each([
    ['primeira inversão', 4],
    ['segunda inversão', 7],
  ])('o acorde maior com baixo na %s em todas as 12 notas', (_, offset) => {
    for (const root of roots) check({ root, suffix: '', bass: pitchClass(root + offset) });
  });
});

describe('chordDiagram: sem palpite', () => {
  it('devolve nulo para sufixo que não sabe ler', () => {
    expect(chordDiagram({ root: 0, suffix: 'alt', bass: null })).toBeNull();
  });
});
