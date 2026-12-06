import { describe, expect, it } from 'vitest';
import { parseKey } from '../key';
import { parseChordPro } from '../parser';
import { convertChordSheet } from './convert-chord-sheet';

/** Monta a cifra de entrada linha a linha, para as colunas ficarem visíveis no teste. */
const sheet = (...lines: string[]) => lines.join('\n');

describe('convertChordSheet', () => {
  it('places each chord of a chord line before the lyric character below it', () => {
    const result = convertChordSheet(
      sheet(
        'G              D', //
        'Luz que brilha no caminho',
      ),
    );

    expect(result.chordPro).toBe('[G]Luz que brilha [D]no caminho');
  });

  it('keeps a chord placed over the middle of a word on that syllable', () => {
    const result = convertChordSheet(
      sheet(
        '      Em', //
        'O caminho',
      ),
    );

    expect(result.chordPro).toBe('O cami[Em]nho');
  });

  it('moves a chord placed over a space to the start of the next word', () => {
    const result = convertChordSheet(
      sheet(
        '   C', //
        'Luz   do dia',
      ),
    );

    expect(result.chordPro).toBe('Luz [C]do dia');
  });

  it('collapses repeated spaces of the lyrics', () => {
    const result = convertChordSheet(
      sheet(
        'G', //
        'Luz  do   dia',
        'Paz  na terra',
      ),
    );

    expect(result.chordPro).toBe(sheet('[G]Luz do dia', 'Paz na terra'));
  });

  it('appends chords placed after the end of the lyric', () => {
    const result = convertChordSheet(
      sheet(
        'G         D7   A', //
        'Luz do dia',
      ),
    );

    expect(result.chordPro).toBe('[G]Luz do dia [D7] [A]');
  });

  it('keeps a chord line without lyrics below as a line of chords', () => {
    const result = convertChordSheet(
      sheet(
        'G   D/F#   Em7(9)', //
        '',
        'C',
        'G',
        'Luz do dia',
      ),
    );

    expect(result.chordPro).toBe(
      sheet(
        '[G] [D/F#] [Em7(9)]', //
        '',
        '[C]',
        '[G]Luz do dia',
      ),
    );
  });

  it('keeps a chord line at the end of the text', () => {
    expect(convertChordSheet('G  D').chordPro).toBe('[G] [D]');
  });

  it('treats a line that mixes chords and words as lyrics', () => {
    const result = convertChordSheet(
      sheet(
        'Em nome de quem canta', //
        'Luz do dia',
      ),
    );

    expect(result.chordPro).toBe(sheet('Em nome de quem canta', 'Luz do dia'));
  });

  it('trims trailing spaces and keeps a single blank line between stanzas', () => {
    const result = convertChordSheet(
      sheet(
        '', //
        'Luz do dia   ',
        '',
        '',
        'Paz na terra',
        '',
      ),
    );

    expect(result.chordPro).toBe(sheet('Luz do dia', '', 'Paz na terra'));
  });

  it('drops the indentation of the lyrics, keeping chords on their syllables', () => {
    const result = convertChordSheet(
      sheet(
        '      Canto novo', //
        'G      D',
        '   Luz do dia',
      ),
    );

    expect(result.chordPro).toBe(sheet('Canto novo', '[G]Luz [D]do dia'));
  });

  it('reads Windows line breaks', () => {
    expect(convertChordSheet('G\r\nLuz\r\nPaz').chordPro).toBe(sheet('[G]Luz', 'Paz'));
  });

  describe('section labels', () => {
    it('turns a bracketed label into a comment, with its chords on the next line', () => {
      const result = convertChordSheet(
        sheet(
          '[Intro] G  D', //
          '[Primeira Parte]',
          'G',
          'Luz do dia',
        ),
      );

      expect(result.chordPro).toBe(
        sheet(
          '{comment: Intro}', //
          '[G] [D]',
          '{comment: Primeira Parte}',
          '[G]Luz do dia',
        ),
      );
    });

    it('accepts a label followed by a colon', () => {
      const result = convertChordSheet(sheet('Solo: Em  C', 'Final:'));

      expect(result.chordPro).toBe(sheet('{comment: Solo}', '[Em] [C]', '{comment: Final}'));
    });

    it('keeps a lyric that ends with a colon', () => {
      expect(convertChordSheet('E o povo disse:').chordPro).toBe('E o povo disse:');
    });

    it('opens a chorus at a chorus label and closes it at the next blank line', () => {
      const result = convertChordSheet(
        sheet(
          '[Refrão]', //
          '',
          'G',
          'Luz do dia',
          '',
          'Paz na terra',
        ),
      );

      expect(result.chordPro).toBe(
        sheet(
          '{start_of_chorus: Refrão}', //
          '[G]Luz do dia',
          '{end_of_chorus}',
          '',
          'Paz na terra',
        ),
      );
    });

    it('closes the chorus at the next label and at the end of the text', () => {
      const result = convertChordSheet(
        sheet(
          'REFRÃO:', //
          'Luz do dia',
          '[Final]',
          '[Refrão]',
          'Paz na terra',
        ),
      );

      expect(result.chordPro).toBe(
        sheet(
          '{start_of_chorus: REFRÃO}', //
          'Luz do dia',
          '{end_of_chorus}',
          '{comment: Final}',
          '{start_of_chorus: Refrão}',
          'Paz na terra',
          '{end_of_chorus}',
        ),
      );
    });
  });

  describe('marks in a chord line', () => {
    it('keeps repetition marks and bars in a line of chords', () => {
      const result = convertChordSheet(sheet('[Intro] G  D  (2x)', '| Em | C | N.C. |'));

      expect(result.chordPro).toBe(
        sheet('{comment: Intro}', '[G] [D] (2x)', '| [Em] | [C] | [N.C.] |'),
      );
    });

    it('moves the repetition mark to the end of the lyric and drops the bars', () => {
      const result = convertChordSheet(
        sheet(
          '| G        | D  2x', //
          '  Luz do dia',
        ),
      );

      expect(result.chordPro).toBe('[G]Luz do dia [D] 2x');
    });

    it('does not take a line of marks without chords as a chord line', () => {
      expect(convertChordSheet(sheet('(2x)', 'Luz')).chordPro).toBe(sheet('(2x)', 'Luz'));
    });
  });

  describe('key', () => {
    it('takes the key from a "Tom:" line and leaves the line out', () => {
      const result = convertChordSheet(sheet('Tom: Em (forma dos acordes)', 'Em', 'Luz'));

      expect(result.key).toEqual(parseKey('Em'));
      expect(result.chordPro).toBe('[Em]Luz');
    });

    it('keeps a "Tom:" line whose key is not recognized', () => {
      const result = convertChordSheet('Tom: livre');

      expect(result.key).toBeNull();
      expect(result.chordPro).toBe('Tom: livre');
    });
  });

  it('counts the chords it places', () => {
    const result = convertChordSheet(sheet('[Intro] G D', 'C   G', 'Luz do dia', 'Paz'));

    expect(result.chordCount).toBe(4);
  });

  it('counts no chords in a text of lyrics only', () => {
    expect(convertChordSheet(sheet('Luz do dia', 'Paz na terra')).chordCount).toBe(0);
  });

  it('keeps chords already written between brackets in the lyrics', () => {
    const result = convertChordSheet('[G]Luz do [D]dia [bis]');

    expect(result.chordPro).toBe('[G]Luz do [D]dia (bis)');
    expect(result.chordCount).toBe(2);
  });

  it('keeps a bracketed label followed by lyrics as a lyric line', () => {
    expect(convertChordSheet('[Refrão] Luz do dia').chordPro).toBe('(Refrão) Luz do dia');
  });

  it('turns brackets and braces of the lyrics into parentheses', () => {
    const result = convertChordSheet('{Luz} do dia [bis]');

    expect(result.chordPro).toBe('(Luz) do dia (bis)');
  });

  it('produces ChordPro that the parser reads without problems', () => {
    const result = convertChordSheet(
      sheet(
        'Canto da Luz (letra fictícia)',
        'Tom: D',
        '',
        '[Intro] D  A/C#  Bm7  G (2x)',
        '',
        '[Primeira Parte]',
        '',
        'D              A/C#',
        '  Luz que brilha no caminho',
        'Bm7             G7M',
        '  Paz que nasce {devagar}',
        '',
        '[Refrão]',
        '',
        'G         A4  A',
        'Canta o povo  reunido',
        'N.C.',
        'Luz!',
      ),
    );

    const song = parseChordPro(result.chordPro);
    expect(song.diagnostics).toEqual([]);
    expect(song.sections.map((section) => section.type)).toEqual(['none', 'chorus']);
    expect(result.chordCount).toBe(12);
  });
});
