import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../parser';
import type { Line, Song } from '../types';
import { withoutRiffs } from './without-riffs';

/** Volta a cifra para ChordPro, uma linha por elemento, para comparar o que sobra. */
function toSource(line: Line): string {
  if (line.kind === 'empty') return '';
  if (line.kind === 'comment') return `{c: ${line.text}}`;
  return line.segments
    .map(({ chord, lyric }) => (chord ? `[${chord.text}]${lyric}` : lyric))
    .join('');
}

const linesOf = (song: Song) => song.sections.flatMap((section) => section.lines.map(toSource));
const shown = (...source: string[]) => linesOf(withoutRiffs(parseChordPro(source.join('\n'))));

const STAFF = [
  'E|-----0-----|',
  'B|---1---1---|',
  'G|-2-------2-|',
  'D|-----------|',
  'A|-0---------|',
  'E|-----------|',
];

describe('withoutRiffs', () => {
  describe('pauta da tablatura', () => {
    it('esconde a pauta com o nome das cordas e mantém a letra', () => {
      expect(shown('{c: Intro}', ...STAFF, '', '[Am]Canto de exemplo')).toEqual([
        '{c: Intro}',
        '',
        '[Am]Canto de exemplo',
      ]);
    });

    it('esconde a pauta com acordes escritos sobre as notas', () => {
      expect(shown('e|-[Am]---0---[C]---1---|', 'B|-----1-------1-----|', 'Letra')).toEqual([
        'Letra',
      ]);
    });

    it('esconde a pauta com técnicas, repetição e casas de dois dígitos', () => {
      expect(
        shown(
          'G|--7h9p7--9b11--12/14--5~~--x--| (2x)',
          'D|-5v---3s5---10\\8--0--3t5----:',
          'Letra',
        ),
      ).toEqual(['Letra']);
    });

    it('esconde a pauta sem o nome das cordas quando ela tem ao menos quatro linhas', () => {
      expect(
        shown('------0-----|', '----1---1---|', '--2-------2-|', '0-----------|', 'Letra'),
      ).toEqual(['Letra']);
    });

    it('mantém uma linha de traços solta, que pode ser só um separador', () => {
      expect(shown('Letra', '--------', 'Mais letra')).toEqual(['Letra', '--------', 'Mais letra']);
    });

    it('nunca esconde letra, mesmo com sílaba esticada ou pauta na mesma linha', () => {
      const lyrics = ['Gló----ria a [G]Deus', 'E assim a[Dm]prendi E|---3-5---|', 'A|ma-te'];
      expect(shown(...lyrics)).toEqual(lyrics);
    });

    it('esconde a marca "Parte 1 de 2" que abre um trecho da pauta', () => {
      expect(shown('Parte 1 de 2', ...STAFF, '', 'Parte 2 de 2:', ...STAFF, '', 'Letra')).toEqual([
        'Letra',
      ]);
    });

    it('mantém "Parte 1 de 2" que não vem antes de uma pauta', () => {
      expect(shown('Parte 1 de 2', 'Letra')).toEqual(['Parte 1 de 2', 'Letra']);
    });
  });

  describe('rótulos de riff, dedilhado, arpejo e tablatura', () => {
    it('esconde o rótulo e as notas escritas como acordes logo abaixo dele', () => {
      expect(
        shown('{c: Riff}', '[B] [C#] [G#/B] [C#]', '[G] [F#] [E] (2x)', '', 'Letra do riff'),
      ).toEqual(['Letra do riff']);
    });

    it('esconde o rótulo cuja tablatura foi escondida', () => {
      expect(shown('{c: Tab - Intro}', '', ...STAFF, '', '{c: Refrão}', '[C]Letra')).toEqual([
        '{c: Refrão}',
        '[C]Letra',
      ]);
    });

    it('reconhece o rótulo sem caixa nem acento e com outras palavras', () => {
      for (const label of ['DEDILHADO - Intro', 'Arpejos', 'Tablatura', 'Tab-Solo', 'riff 2']) {
        expect(shown(`{c: ${label}}`, '[Am] [C]', 'Letra')).toEqual(['Letra']);
      }
    });

    it('não confunde palavra que só começa como um rótulo de riff', () => {
      expect(shown('{c: Tabernáculo}', '[Am] [C]', 'Letra')).toEqual([
        '{c: Tabernáculo}',
        '[Am] [C]',
        'Letra',
      ]);
    });

    it('mantém o rótulo de riff que fica sobre a letra', () => {
      const lyrics = ['{c: Riff}', 'Letra cantada sobre o riff', '[Am]Mais letra'];
      expect(shown(...lyrics)).toEqual(lyrics);
    });

    it('mantém o rótulo que é uma instrução, como "mesmo dedilhado"', () => {
      const lyrics = ['{c: Mesmo dedilhado da primeira parte}', '', '[F]Letra'];
      expect(shown(...lyrics)).toEqual(lyrics);
    });

    it('esconde só as notas que vêm antes da letra', () => {
      expect(shown('{c: Riff}', '[E] [F#]', 'Letra', '[G] [A]')).toEqual(['Letra', '[G] [A]']);
    });
  });

  describe('o resto da cifra', () => {
    it('mantém a introdução e o solo escritos em acordes', () => {
      const chords = ['{c: Intro}', '[G] [Em] [C] [D]', '', '{c: Solo}', '[Am] [F] [G]', '', 'Fim'];
      expect(shown(...chords)).toEqual(chords);
    });

    it('mantém o rótulo comum que fica sem nada, para marcar a parte da música', () => {
      expect(shown('{c: Solo}', ...STAFF, '', '{c: Refrão}', '[C]Letra')).toEqual([
        '{c: Solo}',
        '',
        '{c: Refrão}',
        '[C]Letra',
      ]);
    });

    it('não deixa linhas em branco repetidas onde a tablatura estava', () => {
      expect(shown('[C]Letra', '', ...STAFF, '', '', 'Parte 2 de 2', ...STAFF, '', 'Fim')).toEqual([
        '[C]Letra',
        '',
        'Fim',
      ]);
    });

    it('não começa a música com linha em branco quando a tablatura abria a cifra', () => {
      expect(shown('{c: Riff}', '', ...STAFF, '', 'Letra')).toEqual(['Letra']);
    });

    it('devolve a mesma cifra quando não há riff', () => {
      const song = parseChordPro('{title: Exemplo}\n{c: Intro}\n[G] [D]\n\n[G]Letra');
      expect(withoutRiffs(song)).toBe(song);
    });

    it('preserva metadados e diagnósticos', () => {
      const song = parseChordPro(['{title: Exemplo}', '{key: Am}', '[Am', ...STAFF].join('\n'));
      const result = withoutRiffs(song);
      expect(result.metadata).toEqual(song.metadata);
      expect(result.diagnostics).toEqual(song.diagnostics);
    });
  });

  describe('seções', () => {
    it('remove a seção de riff que fica vazia', () => {
      const song = parseChordPro(
        [
          '{start_of_verse: Riff}',
          '[E] [F#]',
          '{end_of_verse}',
          '{start_of_chorus}',
          '[C]Letra',
          '{end_of_chorus}',
        ].join('\n'),
      );
      expect(withoutRiffs(song).sections.map((section) => section.type)).toEqual(['chorus']);
    });

    it('remove a seção sem rótulo que tinha só a tablatura', () => {
      const song = parseChordPro(
        ['{start_of_verse}', ...STAFF, '{end_of_verse}', '[C]Letra'].join('\n'),
      );
      expect(withoutRiffs(song).sections.map((section) => section.type)).toEqual(['none']);
    });

    it('mantém a seção com rótulo comum, mesmo vazia, para marcar a parte da música', () => {
      const song = parseChordPro(
        ['{start_of_bridge: Solo}', ...STAFF, '{end_of_bridge}'].join('\n'),
      );
      expect(withoutRiffs(song).sections).toEqual([{ type: 'bridge', label: 'Solo', lines: [] }]);
    });
  });
});
