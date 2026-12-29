import { describe, expect, it } from 'vitest';
import { parseChord } from '../chord';
import { chordTones } from '../diagram/chord-tones';
import { DIAGRAM_FRETS } from '../diagram/chord-diagram';
import { TUNINGS } from '../tuner/tunings';
import { bassDiagram, type BassDiagram, type BassInstrument } from './bass-diagram';

function diagramOf(symbol: string, instrument: BassInstrument = 'bass-4'): BassDiagram {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(`acorde inválido no teste: ${symbol}`);
  return bassDiagram(chord, instrument);
}

/** "grau@corda:casa", com a corda contada da mais grave (0); * na nota que o baixo toca. */
const shape = (symbol: string, instrument?: BassInstrument) =>
  diagramOf(symbol, instrument).notes.map(
    ({ degree, string, fret, played }) => `${played ? '*' : ''}${degree}@${string}:${fret}`,
  );

const pitchClass = (value: number) => ((value % 12) + 12) % 12;

describe('bassDiagram: tônica, terça, quinta e oitava no braço', () => {
  it.each([
    ['C', ['*1@1:3', '3@2:2', '5@3:0', '8@3:5']],
    ['E', ['*1@0:0', '3@0:4', '5@1:2', '8@2:2']],
    ['Am', ['*1@1:0', '3@1:3', '5@2:2', '8@3:2']],
    ['Bb', ['*1@1:1', '3@2:0', '5@2:3', '8@3:3']],
    ['D', ['*1@1:5', '3@2:4', '5@2:7', '8@3:7']],
  ])('%s em quatro cordas', (symbol, expected) => {
    expect(shape(symbol)).toEqual(expected);
  });

  it('usa a corda Si quando o baixo tem cinco cordas', () => {
    expect(shape('C', 'bass-5')).toEqual(['*1@0:1', '3@1:0', '5@1:3', '8@2:3']);
  });
});

describe('bassDiagram: qualidade do acorde', () => {
  it('troca a terça pela quarta no acorde suspenso', () => {
    expect(diagramOf('Csus4').notes.map((note) => note.degree)).toEqual([1, 4, 5, 8]);
  });

  it('não inventa terça no acorde de potência', () => {
    expect(diagramOf('C5').notes.map((note) => note.degree)).toEqual([1, 5, 8]);
  });

  it('fica com a terça maior quando há nona aumentada', () => {
    const thirds = shape('C7(#9)').filter((note) => note.startsWith('3@'));
    expect(thirds).toEqual(['3@2:2']);
  });

  it('mostra só tônica e oitava quando não sabe ler o acorde', () => {
    expect(diagramOf('Calt').notes.map((note) => note.degree)).toEqual([1, 8]);
  });
});

describe('bassDiagram: baixo invertido', () => {
  it('destaca a nota depois da barra, na posição mais grave', () => {
    expect(shape('C/E')).toEqual(['*3@0:0', '1@1:3', '3@2:2', '5@3:0', '8@3:5']);
  });

  it('dispensa a oitava quando ela afastaria o desenho do baixo pedido', () => {
    expect(shape('D/F#')).toEqual(['*3@0:2', '1@2:0', '5@3:2', '3@2:4'].sort(byPitch));
  });

  it('mostra o grau do baixo que não é nota do acorde', () => {
    expect(diagramOf('C/Bb').notes.find((note) => note.played)?.degree).toBe(7);
  });

  it('não repete a nota quando o baixo já é a mais grave do desenho', () => {
    expect(shape('G/B').filter((note) => note.endsWith('@1:2'))).toEqual(['*3@1:2']);
  });
});

function byPitch(a: string, b: string) {
  const pitch = (note: string) => {
    const [string = 0, fret = 0] = (note.split('@')[1] ?? '').split(':').map(Number);
    return (TUNINGS['bass-4'].strings[string] ?? 0) + fret;
  };
  return pitch(a) - pitch(b);
}

describe('bassDiagram: todo desenho cabe na mão e tem as notas certas', () => {
  const suffixes = ['', 'm', '7', '7M', 'm7', 'sus4', 'sus2', 'dim', 'aug', 'm7(b5)', '6/9', 'alt'];
  const roots = Array.from({ length: 12 }, (_, root) => root);
  const basses = [null, ...Array.from({ length: 12 }, (_, offset) => offset)];
  const instruments: BassInstrument[] = ['bass-4', 'bass-5'];

  it.each(instruments.flatMap((instrument) => suffixes.map((suffix) => ({ instrument, suffix }))))(
    '$instrument, sufixo "$suffix", nas 12 notas e com qualquer baixo',
    ({ instrument, suffix }) => {
      for (const root of roots) {
        for (const offset of basses) {
          const bass = offset === null ? null : pitchClass(root + offset);
          const label = `${root}${suffix}/${bass ?? ''}`;
          const { baseFret, notes } = bassDiagram({ root, suffix, bass }, instrument);
          const pitchOf = (note: (typeof notes)[number]) =>
            pitchClass((TUNINGS[instrument].strings[note.string] ?? 0) + note.fret);

          const played = notes.filter((note) => note.played);
          expect(played, label).toHaveLength(1);
          expect(played.map(pitchOf), label).toEqual([bass ?? root]);
          expect(notes.filter((note) => note.degree === 1).map(pitchOf), label).toContain(root);

          const allowed = new Set([0, ...tonesOf(suffix)].map((tone) => pitchClass(root + tone)));
          for (const note of notes) {
            if (!note.played) expect(allowed, label).toContain(pitchOf(note));
            const inWindow = note.fret >= baseFret && note.fret < baseFret + DIAGRAM_FRETS;
            expect(inWindow || (note.fret === 0 && baseFret === 1), label).toBe(true);
          }
          const places = notes.map((note) => `${note.string}:${note.fret}`);
          expect(new Set(places).size, label).toBe(places.length);
        }
      }
    },
  );
});

function tonesOf(suffix: string): number[] {
  const tones = chordTones(suffix);
  return tones ? [...tones.required, ...tones.optional] : [];
}
