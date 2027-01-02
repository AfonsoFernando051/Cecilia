import { describe, expect, it } from 'vitest';
import { parseKey } from './key';
import { parseChordPro } from './parser';
import { withoutRiffs } from './riffs/without-riffs';
import { songChords } from './song-chords';
import { transposeSong } from './transpose-song';
import type { Line, MusicalKey, Song } from './types';

const linesOf = (song: Song): Line[] => song.sections.flatMap((section) => section.lines);

/** A linha como pares [o que fica em cima, letra]; o rótulo, como o próprio texto. */
const read = (source: string) =>
  linesOf(parseChordPro(source)).map((line) =>
    line.kind === 'lyrics'
      ? line.segments.map(({ chord, lyric }) => [chord?.text ?? null, lyric])
      : line.kind === 'comment'
        ? line.text
        : '',
  );

/** Só os acordes reconhecidos, os que ganham cor e acompanham o tom. */
const chordsIn = (source: string) => songChords(parseChordPro(source)).map(({ text }) => text);

const key = (name: string): MusicalKey => {
  const parsed = parseKey(name);
  if (!parsed) throw new Error(`invalid key in test: ${name}`);
  return parsed;
};

describe('bare chord lines with separators', () => {
  it.each([
    ['parentheses around the line', '( F  C  G )', ['F', 'C', 'G']],
    ['attached parentheses', '(Eb Ab Db)', ['Eb', 'Ab', 'Db']],
    ['an optional chord', 'F   C   G   (G7)', ['F', 'C', 'G', 'G7']],
    ['a closing parenthesis after a suffix with its own', '(D A7(9))', ['D', 'A7(9)']],
    ['a dash', 'C7   Gm   - Bb   F', ['C7', 'Gm', 'Bb', 'F']],
    ['bars', '| G  D | Em |', ['G', 'D', 'Em']],
    ['a repetition', 'Am F (2x)', ['Am', 'F']],
    ['a slash and a colon between chords', ': D G / 3x A', ['D', 'G', 'A']],
    ['colons around the bars', ': G Am : F9 : G :', ['G', 'Am', 'F9']],
    ['an asterisk', 'F#  G5*', ['F#', 'G5']],
  ])('reads the chords of a line with %s', (_case, source, chords) => {
    expect(chordsIn(source)).toEqual(chords);
  });

  it('keeps the separators in the line of the chords, out of the lyrics', () => {
    expect(read('F  (G7) 2x')).toEqual([
      [
        ['F', '  '],
        ['(', ''],
        ['G7', ''],
        [')', ' '],
        ['2x', ''],
      ],
    ]);
  });

  it('puts the chords and their separators over the lyrics below, which stay intact', () => {
    const [line] = linesOf(parseChordPro('C    (G7)\nLuz que brilha'));

    expect(line?.kind === 'lyrics' && line.segments.map((s) => s.lyric).join('')).toBe(
      'Luz que brilha',
    );
    expect(read('C    (G7)\nLuz que brilha')[0]).toEqual([
      ['C', 'Luz q'],
      ['(', 'u'],
      ['G7', 'e '],
      [')', 'brilha'],
    ]);
  });

  it('transposes only the chords', () => {
    const song = transposeSong(parseChordPro('(C  F/A) - G7 (2x)'), {
      from: key('C'),
      to: key('D'),
    });
    const [line] = linesOf(song);

    expect(line?.kind === 'lyrics' && line.segments.map(({ chord }) => chord?.text)).toEqual([
      '(',
      'D',
      'G/B',
      ')',
      '-',
      'A7',
      '(2x)',
    ]);
  });

  it('does not warn about the separators', () => {
    expect(parseChordPro('( F  C ) - G (2x)').diagnostics).toEqual([]);
  });
});

describe('a single bare chord', () => {
  it.each(['C', 'Em', 'D7/9+', '  Bb', '(G)', 'E (2x)', '| A |'])(
    'reads %j as a chord',
    (source) => {
      expect(chordsIn(source)).toHaveLength(1);
    },
  );

  it('goes over the lyrics below', () => {
    expect(read('    C\nLuz que brilha')).toEqual([
      [
        [null, 'Luz '],
        ['C', 'que brilha'],
      ],
    ]);
  });

  it.each(['A', 'E', 'E...', 'E -', '(2x)', '|', 'N.C.'])('leaves %j as lyrics', (source) => {
    expect(read(source)).toEqual([[[null, source]]]);
  });
});

describe('a label and its chords on the same line', () => {
  it.each([
    ['Intro: Cm  Bb', 'Intro', ['Cm', 'Bb']],
    ['Intro: E', 'Intro', ['E']],
    ['[Intro] Am F (3x)', 'Intro', ['Am', 'F']],
    ['[Intro]B7', 'Intro', ['B7']],
    ['[Final] : Dm C', 'Final', ['Dm', 'C']],
    ['(intro) C (13x)', 'intro', ['C']],
    ['(Intro): Am (2x)', 'Intro', ['Am']],
    ['Intro  G D', 'Intro', ['G', 'D']],
    ['Intro. G D', 'Intro.', ['G', 'D']],
    ['Introd. D D9', 'Introd.', ['D', 'D9']],
    ['(Passagem) G D', 'Passagem', ['G', 'D']],
    ['Base G D', 'Base', ['G', 'D']],
    ['Instrumental G D', 'Instrumental', ['G', 'D']],
    ['Solo 2 - G D', 'Solo 2', ['G', 'D']],
    ['Riff: G D', 'Riff', ['G', 'D']],
  ])('reads %j as a label above the chords', (source, label, chords) => {
    expect(read(source)).toHaveLength(2);
    expect(read(source)[0]).toBe(label);
    expect(chordsIn(source)).toEqual(chords);
  });

  it('keeps the chords of the label on their own line, not over the first verse', () => {
    expect(read('Intro: G D\nLuz que brilha')).toEqual([
      'Intro',
      [
        ['G', ' '],
        ['D', ''],
      ],
      [[null, 'Luz que brilha']],
    ]);
  });

  it('does not take a labelled line as the lyrics of the chords above', () => {
    expect(read('G D\nFinal: C G')).toHaveLength(3);
  });

  it.each([
    'Parte A',
    'Parte B (2x)',
    'Tom: G',
    'Afinação: E A D G B E',
    'Capotraste: 2',
    'Intro',
    'Refrão:',
    'Jesus disse: vem',
    '(A Deus)',
    'E|--0--3--|',
    'E-------------------',
    '(D)-----------------',
    'B------ G------',
    'Tuning (both guitars): Eb Ab Db',
  ])('leaves %j as it is', (source) => {
    expect(chordsIn(source)).toEqual([]);
    expect(read(source)).toEqual([[[null, source]]]);
  });

  it('hides the chords of a riff label with the riffs', () => {
    expect(linesOf(withoutRiffs(parseChordPro('Riff: G D\n\nLuz')))).toEqual([
      { kind: 'lyrics', segments: [{ chord: null, lyric: 'Luz' }] },
    ]);
  });
});
