import { describe, expect, it } from 'vitest';
import { parseChordPro } from './parser';
import type { Line, Segment } from './types';

const lyricLines = (source: string): Line[] =>
  parseChordPro(source).sections.flatMap((s) => s.lines);

const segmentsOf = (line: Line | undefined): readonly Segment[] => {
  if (line?.kind !== 'lyrics') throw new Error('expected lyrics line');
  return line.segments;
};

const chordText = (segment: Segment | undefined) => segment?.chord?.text ?? null;

describe('parseChordPro metadata', () => {
  it('reads title, subtitle, artist and key directives, including short forms', () => {
    const song = parseChordPro(
      '{t: Luz da Manhã}\n{st: Versão de ensaio}\n{artist: Grupo Exemplo}\n{key: G}',
    );

    expect(song.metadata).toEqual({
      title: 'Luz da Manhã',
      subtitle: 'Versão de ensaio',
      artist: 'Grupo Exemplo',
      key: 'G',
    });
    expect(song.diagnostics).toEqual([]);
  });

  it('warns about an invalid key', () => {
    const song = parseChordPro('{key: H}');

    expect(song.metadata.key).toBeUndefined();
    expect(song.diagnostics).toEqual([{ code: 'invalid-key', severity: 'warning', line: 1 }]);
  });
});

describe('parseChordPro lyrics', () => {
  it('splits a line into chord and lyric segments', () => {
    const [line] = lyricLines('[G]Passo a passo [C/G]sigo o [D]caminho');

    expect(segmentsOf(line).map((s) => [chordText(s), s.lyric])).toEqual([
      ['G', 'Passo a passo '],
      ['C/G', 'sigo o '],
      ['D', 'caminho'],
    ]);
  });

  it('keeps text before the first chord in a segment without chord', () => {
    const [line] = lyricLines('Vem, [Am]luz');

    expect(segmentsOf(line).map((s) => [chordText(s), s.lyric])).toEqual([
      [null, 'Vem, '],
      ['Am', 'luz'],
    ]);
  });

  it('supports chord-only lines', () => {
    const [line] = lyricLines('[G] [D/F#] [Em]');

    expect(segmentsOf(line).map(chordText)).toEqual(['G', 'D/F#', 'Em']);
  });

  it('reads a line of bare chords, written without brackets, as chords', () => {
    const [line] = lyricLines('F#m E/G# Asus4 A Bm7/9 C#sus4 C#');

    expect(segmentsOf(line).map(chordText)).toEqual([
      'F#m',
      'E/G#',
      'Asus4',
      'A',
      'Bm7/9',
      'C#sus4',
      'C#',
    ]);
    expect(segmentsOf(line).every((segment) => segment.lyric.trim() === '')).toBe(true);
  });

  it('reads the chords of a text pasted from the web, with invisible characters', () => {
    const zeroWidth = '\u200B';
    const [chords] = lyricLines(`E   G#m${zeroWidth}`);
    const [inline] = lyricLines(`[F#m${zeroWidth}]Can${zeroWidth}to`);

    expect(segmentsOf(chords).map(chordText)).toEqual(['E', 'G#m']);
    expect(segmentsOf(inline)).toMatchObject([{ chord: { text: 'F#m' }, lyric: 'Canto' }]);
  });

  it('puts a line of bare chords over the lyrics below, by column', () => {
    const lines = lyricLines('    G     D/F#\nLuz que brilha\nOutra linha');

    expect(lines).toHaveLength(2);
    expect(segmentsOf(lines[0]).map(({ chord, lyric }) => [chord?.text ?? null, lyric])).toEqual([
      [null, 'Luz '],
      ['G', 'que br'],
      ['D/F#', 'ilha'],
    ]);
  });

  it('keeps bare chords past the end of the lyrics close to it, in order', () => {
    const [line] = lyricLines('G                    C         D\nLuz');

    expect(segmentsOf(line).map(({ chord, lyric }) => [chord?.text ?? null, lyric])).toEqual([
      ['G', 'Luz '],
      ['C', ' '],
      ['D', ''],
    ]);
  });

  it.each([
    ['an empty line', 'G D\n\nLuz'],
    ['a line with its own chords', 'G D\n[C]Luz'],
    ['another line of chords', 'G D\nEm C'],
    ['a tablature', 'G D\nE|--0--3--|'],
    ['a directive', 'G D\n{comment: Luz}'],
    ['a section label', 'G D\nRefrão:'],
  ])('leaves bare chords on their own line before %s', (_case, source) => {
    const [line] = lyricLines(source);

    expect(segmentsOf(line).map(({ chord, lyric }) => [chord?.text, lyric])).toEqual([
      ['G', ' '],
      ['D', ''],
    ]);
  });

  it('keeps as lyrics a short line that is also a word, or a line with any other word', () => {
    expect(segmentsOf(lyricLines('E')[0]).map(chordText)).toEqual([null]);
    expect(segmentsOf(lyricLines('A Deus')[0]).map(chordText)).toEqual([null]);
    expect(segmentsOf(lyricLines('Em Ti')[0]).map(chordText)).toEqual([null]);
  });

  it('keeps the lyric text intact when chords are removed', () => {
    const source = '  [F#m7]Canto  novo, [Bb9]canto  [G7M]simples  ';
    const [line] = lyricLines(source);

    expect(
      segmentsOf(line)
        .map((s) => s.lyric)
        .join(''),
    ).toBe('  Canto  novo, canto  simples  ');
  });

  it('warns that a chord with a capital M alone is read as major', () => {
    const song = parseChordPro('[BM]Luz\nD BM\n[CM7]no [Bm]caminho');

    expect(song.diagnostics).toEqual([
      { code: 'ambiguous-major', severity: 'warning', line: 1 },
      { code: 'ambiguous-major', severity: 'warning', line: 2 },
    ]);
  });

  it('treats unknown bracket content as an annotation with a warning', () => {
    const song = parseChordPro('[xyz]texto');
    const [segment] = segmentsOf(song.sections[0]?.lines[0]);

    expect(segment?.chord).toEqual({ kind: 'annotation', text: 'xyz' });
    expect(song.diagnostics).toEqual([
      { code: 'unrecognized-chord', severity: 'warning', line: 1 },
    ]);
  });

  it('accepts N.C. as an annotation without warning', () => {
    const song = parseChordPro('[N.C.]pausa');

    expect(segmentsOf(song.sections[0]?.lines[0])[0]?.chord).toEqual({
      kind: 'annotation',
      text: 'N.C.',
    });
    expect(song.diagnostics).toEqual([]);
  });

  it('keeps an unclosed bracket as lyric text and reports an error', () => {
    const song = parseChordPro('[G]Primeira\n[C segunda');

    expect(segmentsOf(song.sections[0]?.lines[1]).map((s) => [chordText(s), s.lyric])).toEqual([
      [null, '[C segunda'],
    ]);
    expect(song.diagnostics).toEqual([{ code: 'unclosed-chord', severity: 'error', line: 2 }]);
  });

  it('handles CRLF line endings', () => {
    expect(lyricLines('[G]um\r\n[C]dois').map((l) => segmentsOf(l)[0]?.lyric)).toEqual([
      'um',
      'dois',
    ]);
  });
});

describe('parseChordPro structure', () => {
  it('groups lines into labelled sections', () => {
    const song = parseChordPro(
      '[G]antes\n{soc: Refrão}\n[C]coro\n{eoc}\n{start_of_verse}\n[D]verso\n{end_of_verse}',
    );

    expect(song.sections.map((s) => [s.type, s.label, s.lines.length])).toEqual([
      ['none', undefined, 1],
      ['chorus', 'Refrão', 1],
      ['verse', undefined, 1],
    ]);
  });

  it('turns comment directives into comment lines and ignores # lines', () => {
    const lines = lyricLines('# nota interna\n{c: Repetir duas vezes}\n\n[G]fim');

    expect(lines.map((l) => l.kind)).toEqual(['comment', 'empty', 'lyrics']);
    expect(lines[0]).toEqual({ kind: 'comment', text: 'Repetir duas vezes' });
  });

  it('warns about unknown directives and ignores them', () => {
    const song = parseChordPro('{capo: 2}\n[G]a');

    expect(song.diagnostics).toEqual([{ code: 'unknown-directive', severity: 'warning', line: 1 }]);
    expect(lyricLines('{capo: 2}\n[G]a')).toHaveLength(1);
  });

  it('reports a malformed directive and keeps the text as lyrics', () => {
    const song = parseChordPro('{soc');

    expect(song.diagnostics).toEqual([{ code: 'malformed-directive', severity: 'error', line: 1 }]);
    expect(segmentsOf(song.sections[0]?.lines[0])[0]?.lyric).toBe('{soc');
  });

  it('warns about a section end without a start', () => {
    expect(parseChordPro('{eoc}').diagnostics).toEqual([
      { code: 'unexpected-section-end', severity: 'warning', line: 1 },
    ]);
  });

  it('warns about a section left open, at the line where it started', () => {
    expect(parseChordPro('{soc}\n[G]a').diagnostics).toEqual([
      { code: 'unclosed-section', severity: 'warning', line: 1 },
    ]);
  });

  it('closes an open section when another one starts', () => {
    const song = parseChordPro('{soc}\n[G]a\n{sov}\n[C]b\n{eov}');

    expect(song.sections.map((s) => s.type)).toEqual(['chorus', 'verse']);
    expect(song.diagnostics).toEqual([{ code: 'unclosed-section', severity: 'warning', line: 1 }]);
  });

  it('returns an empty song for empty input', () => {
    expect(parseChordPro('')).toEqual({ metadata: {}, sections: [], diagnostics: [] });
  });
});
