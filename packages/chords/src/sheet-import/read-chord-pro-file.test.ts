import { describe, expect, it } from 'vitest';
import { formatKey } from '../key';
import { parseChordPro } from '../parser';
import { readChordProFile } from './read-chord-pro-file';

const file = (...lines: string[]) => lines.join('\n');

describe('readChordProFile', () => {
  it('takes title, artist and key out of the sheet, which has fields for them', () => {
    const read = readChordProFile(
      file('{title: Canto Fictício}', '{artist: Autor Um}', '{key: A}', '', '[A]Luz do [E]dia'),
    );

    expect(read.title).toBe('Canto Fictício');
    expect(read.artist).toBe('Autor Um');
    expect(read.key && formatKey(read.key)).toBe('A');
    expect(read.chordPro).toBe('[A]Luz do [E]dia');
    expect(read.chordCount).toBe(2);
    expect(read.songCount).toBe(1);
  });

  it('knows the short names, the meta directive and any case', () => {
    const read = readChordProFile(
      file('{T:Canto}', '{ST: Autor Um}', '{meta: key Bm}', '{SOC}', '[Bm]Luz', '{EOC}'),
    );

    expect(read).toMatchObject({ title: 'Canto', artist: 'Autor Um' });
    expect(read.key && formatKey(read.key)).toBe('Bm');
    expect(read.chordPro).toBe('{start_of_chorus}\n[Bm]Luz\n{end_of_chorus}');
  });

  it('keeps the subtitle in the sheet when the artist is told', () => {
    const read = readChordProFile(file('{artist: Autor}', '{subtitle: Versão breve}', '[G]Luz'));

    expect(read.artist).toBe('Autor');
    expect(read.chordPro).toBe('{subtitle: Versão breve}\n[G]Luz');
  });

  it('turns what the app does not draw into comments, and drops the layout', () => {
    const read = readChordProFile(
      file(
        '{columns: 2}',
        '{define: G base-fret 1 frets 3 2 0 0 0 3}',
        '# anotação de quem digitou',
        '{ci: Suave}',
        '{start_of_verse: label="Estrofe 1"}',
        '[G]Luz',
        '{end_of_verse}',
        '{chorus}',
        '{sot: Introdução}',
        'e|--3--|',
        '{eot}',
        '{copyright: 2020 Autor Um}',
      ),
    );

    expect(read.chordPro).toBe(
      file(
        '{comment: Suave}',
        '{start_of_verse: Estrofe 1}',
        '[G]Luz',
        '{end_of_verse}',
        '{comment: Refrão}',
        '{comment: Introdução}',
        'e|--3--|',
        '{comment: © 2020 Autor Um}',
      ),
    );
    expect(parseChordPro(read.chordPro).diagnostics).toEqual([]);
  });

  it('leaves out music notation, which is not text to read', () => {
    const read = readChordProFile(
      file('[G]Luz', '{start_of_abc}', 'X:1', '{end_of_abc}', '[D]Paz'),
    );

    expect(read.chordPro).toBe('[G]Luz\n[D]Paz');
  });

  it('tells the capo, which changes how the chords sound', () => {
    expect(readChordProFile(file('{capo: 2}', '[G]Luz')).capo).toBe(2);
    expect(readChordProFile(file('{capo: 0}', '[G]Luz')).capo).toBeNull();
    expect(readChordProFile('[G]Luz').capo).toBeNull();
  });

  it('reads the first of the songs of a songbook, and counts them', () => {
    const read = readChordProFile(
      file('{new_song}', '{t: Um}', '[G]Luz', '{ns}', '{t: Dois}', '[A]Paz'),
    );

    expect(read).toMatchObject({ title: 'Um', chordPro: '[G]Luz', songCount: 2 });
  });

  it('converts a text with the chords above the lyrics, which is not ChordPro', () => {
    const read = readChordProFile(file('Tom: G', 'G        D', 'Luz do   dia'));

    expect(read.key && formatKey(read.key)).toBe('G');
    expect(read.chordPro).toBe('[G]Luz do [D]dia');
    expect(read.songCount).toBe(1);
  });

  it('reads files from Windows, with a byte order mark and carriage returns', () => {
    expect(readChordProFile('\uFEFF{title: Canto}\r\n[G]Luz\r\n')).toMatchObject({
      title: 'Canto',
      chordPro: '[G]Luz',
    });
  });

  it('counts no chord in lyrics alone', () => {
    expect(readChordProFile(file('{title: Canto}', 'Luz do dia'))).toMatchObject({
      chordCount: 0,
      chordPro: 'Luz do dia',
    });
  });

  it('keeps an invalid key out instead of guessing', () => {
    expect(readChordProFile(file('{key: Z9}', '[G]Luz')).key).toBeNull();
  });
});
