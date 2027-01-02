import { describe, expect, it } from 'vitest';
import { listKeys, parseKey } from './key';
import { parseChordPro } from './parser';
import { transposeSong } from './transpose-song';
import type { Song } from './types';

const key = (name: string) => {
  const parsed = parseKey(name);
  if (!parsed) throw new Error(`invalid key in test: ${name}`);
  return parsed;
};

const chordTexts = (song: Song) =>
  song.sections.flatMap((section) =>
    section.lines.flatMap((line) =>
      line.kind === 'lyrics' ? line.segments.map((s) => s.chord?.text ?? null) : [],
    ),
  );

const lyrics = (song: Song) =>
  song.sections.flatMap((section) =>
    section.lines.flatMap((line) =>
      line.kind === 'lyrics' ? line.segments.map((s) => s.lyric) : [],
    ),
  );

const source =
  '{key: G}\n[G]Luz que [D/F#]nasce, [Em7]luz que [C7M]guia\n[Am7]Passo a [D4(9)]passo [N.C.]fim';

describe('transposeSong', () => {
  it('transposes chords to the target key with its spelling', () => {
    const song = transposeSong(parseChordPro(source), { from: key('G'), to: key('A') });

    expect(chordTexts(song)).toEqual(['A', 'E/G#', 'F#m7', 'D7M', 'Bm7', 'E4(9)', 'N.C.']);
  });

  it('uses flats when the target key is a flat key', () => {
    const song = transposeSong(parseChordPro(source), { from: key('G'), to: key('Bb') });

    expect(chordTexts(song)).toEqual(['Bb', 'F/A', 'Gm7', 'Eb7M', 'Cm7', 'F4(9)', 'N.C.']);
  });

  it('never changes the lyrics', () => {
    const original = parseChordPro(source);
    const song = transposeSong(original, { from: key('G'), to: key('Db') });

    expect(lyrics(song)).toEqual(lyrics(original));
  });

  it('keeps the original text when the keys are the same', () => {
    const original = parseChordPro('[A#]texto');

    expect(chordTexts(transposeSong(original, { from: key('Bb'), to: key('Bb') }))).toEqual(['A#']);
  });

  it('returns to the original chords after a round trip through every key', () => {
    const original = parseChordPro(source);
    for (const target of listKeys('major')) {
      const there = transposeSong(original, { from: key('G'), to: target });
      const back = transposeSong(there, { from: target, to: key('G') });
      expect(chordTexts(back)).toEqual(chordTexts(original));
    }
  });

  it('does not mutate the original song', () => {
    const original = parseChordPro(source);
    const snapshot: unknown = JSON.parse(JSON.stringify(original));

    transposeSong(original, { from: key('G'), to: key('E') });

    expect(original).toEqual(snapshot);
  });

  it('preserves metadata, comments and diagnostics', () => {
    const original = parseChordPro('{title: Exemplo}\n{c: Intro}\n[xyz]a');
    const song = transposeSong(original, { from: key('C'), to: key('D') });

    expect(song.metadata).toEqual(original.metadata);
    expect(song.diagnostics).toEqual(original.diagnostics);
    expect(song.sections[0]?.lines[0]).toEqual({ kind: 'comment', text: 'Intro' });
  });

  it('leaves no chord in the old key when the text came with invisible characters', () => {
    const song = transposeSong(parseChordPro('E  G#m\u200B\nLuz da manhã\n[A]canta'), {
      from: key('E'),
      to: key('F'),
    });

    expect(chordTexts(song)).toEqual(['F', 'Am', 'Bb']);
    expect(lyrics(song).join('')).toBe('Luz da manhãcanta');
  });
});
