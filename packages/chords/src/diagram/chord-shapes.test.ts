import { describe, expect, it } from 'vitest';
import { parseChord } from '../chord';
import { chordDiagram } from './chord-diagram';
import { chordShapes, DIAGRAM_FRETS, shapeId } from './chord-shapes';
import { pitchClassAt } from './fretboard';
import { withNextShape, type ChosenShapes } from './chosen-shapes';

function chordOf(symbol: string) {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(`acorde inválido no teste: ${symbol}`);
  return chord;
}

const idsOf = (symbol: string) => chordShapes(chordOf(symbol)).map(shapeId);
const shown = (symbol: string, chosen: ChosenShapes) => {
  const diagram = chordDiagram(chordOf(symbol), chosen);
  return diagram && shapeId(diagram);
};

describe('chordShapes (BR86)', () => {
  it('começa pela forma de referência e segue pelo braço', () => {
    expect(idsOf('E')).toEqual([
      '0-2-2-1-0-0',
      'x-x-2-4-5-4',
      'x-7-6-4-5-4',
      'x-7-9-9-9-7',
      '12-11-9-9-9-12',
    ]);
  });

  it.each(['E', 'B7', 'E7', 'A', 'C#m', 'F#m', 'B', 'C', 'G', 'D', 'Am7', 'D/F#', 'Bm7(b5)', 'C9'])(
    'oferece mais de uma forma de %s, sem repetir',
    (symbol) => {
      const ids = idsOf(symbol);

      expect(ids.length).toBeGreaterThan(1);
      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it('só oferece formas com o baixo do acorde como nota mais grave, dentro do desenho', () => {
    for (const root of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
      for (const suffix of ['', 'm', '7', 'm7', '7M', 'sus4', '9', 'dim']) {
        const chord = chordOf(`${root}${suffix}`);
        for (const { baseFret, strings } of chordShapes(chord)) {
          const lowest = strings.findIndex((string) => string.kind !== 'muted');
          const string = strings[lowest];
          const fret = string?.kind === 'fretted' ? string.fret : 0;
          expect(pitchClassAt(lowest, fret)).toBe(chord.root);
          for (const played of strings) {
            if (played.kind === 'fretted')
              expect(played.fret - baseFret).toBeLessThan(DIAGRAM_FRETS);
          }
        }
      }
    }
  });

  it('não oferece a mesma forma com cordas a menos', () => {
    expect(idsOf('C')).toContain('x-3-2-0-1-0');
    expect(idsOf('C')).not.toContain('x-3-2-0-x-x');
  });

  it('não oferece nada para o acorde que não sabe ler', () => {
    expect(chordShapes({ root: 0, suffix: 'xyz', bass: null } as never)).toEqual([]);
  });
});

describe('a forma escolhida (BR86)', () => {
  it('mostra a forma de referência enquanto nada foi escolhido', () => {
    expect(shown('E', {})).toBe('0-2-2-1-0-0');
  });

  it('passa à forma seguinte e, depois da última, volta à de referência', () => {
    const total = idsOf('E').length;
    let chosen: ChosenShapes = {};
    const seen = Array.from({ length: total }, () => {
      chosen = withNextShape(chordOf('E'), chosen);
      return shown('E', chosen);
    });

    expect(seen).toEqual([...idsOf('E').slice(1), '0-2-2-1-0-0']);
    expect(chosen).toEqual({});
  });

  it('muda só o acorde escolhido', () => {
    const chosen = withNextShape(chordOf('E'), {});

    expect(shown('A', chosen)).toBe('x-0-2-2-2-0');
    expect(shown('E7', chosen)).toBe('0-2-0-1-0-0');
    expect(shown('E/G#', chosen)).toBe(shown('E/G#', {}));
  });

  it('vale para o mesmo acorde escrito de outro jeito', () => {
    const chosen = withNextShape(chordOf('C7M'), {});

    expect(shown('Cmaj7', chosen)).toBe(shown('C7M', chosen));
    expect(shown('Cmaj7', chosen)).not.toBe(shown('Cmaj7', {}));
  });

  it('volta à forma de referência quando a guardada não existe mais', () => {
    const [key] = Object.keys(withNextShape(chordOf('E'), {}));

    expect(shown('E', { [key ?? '']: '9-9-9-9-9-9' })).toBe('0-2-2-1-0-0');
  });
});
