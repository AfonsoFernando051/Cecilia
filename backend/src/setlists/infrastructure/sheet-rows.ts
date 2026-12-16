import type { Segment } from '@missa/chords';

export interface SheetRow {
  readonly chords: string;
  readonly lyrics: string;
}

/**
 * A linha da cifra em duas fileiras de largura fixa, com cada acorde sobre a sílaba em que entra,
 * quebrada em `columns` colunas. Serve ao PDF e aos slides, que usam fonte monoespaçada.
 */
export function sheetRows(segments: readonly Segment[], columns: number): SheetRow[] {
  const rows: SheetRow[] = [];
  let chords = '';
  let lyrics = '';
  for (const segment of segments) {
    const chord = printable(segment.chord?.text ?? '');
    const lyric = printable(segment.lyric);
    const width = Math.max(chord ? chord.length + 1 : 0, lyric.length);
    if (lyrics && lyrics.length + width > columns && chord) {
      rows.push({ chords, lyrics });
      chords = '';
      lyrics = '';
    }
    chords += chord.padEnd(width);
    lyrics += lyric.padEnd(width);
    while (lyrics.length > columns) {
      rows.push({ chords: chords.slice(0, columns), lyrics: lyrics.slice(0, columns) });
      chords = chords.slice(columns);
      lyrics = lyrics.slice(columns);
    }
  }
  if (lyrics) rows.push({ chords, lyrics });
  return rows;
}

export function printable(text: string) {
  return text.normalize('NFC').replaceAll('♯', '#').replaceAll('♭', 'b').replaceAll('\t', '    ');
}
