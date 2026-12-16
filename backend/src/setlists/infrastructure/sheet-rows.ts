import type { Segment } from '@missa/chords';

export interface SheetRow {
  readonly chords: string;
  readonly lyrics: string;
}

/**
 * A linha da cifra em duas fileiras de largura fixa, com cada acorde sobre a sílaba em que entra,
 * quebrada em `columns` colunas no último espaço da letra sem acorde em cima. Serve ao PDF e aos
 * slides, que usam fonte monoespaçada.
 */
export function sheetRows(segments: readonly Segment[], columns: number): SheetRow[] {
  let chords = '';
  let lyrics = '';
  for (const segment of segments) {
    const chord = printable(segment.chord?.text ?? '');
    const lyric = printable(segment.lyric);
    const width = Math.max(chord ? chord.length + 1 : 0, lyric.length);
    chords += chord.padEnd(width);
    lyrics += lyric.padEnd(width);
  }
  const rows: SheetRow[] = [];
  while (lyrics.length > columns) {
    const cut = breakPoint(chords, lyrics, columns);
    rows.push({ chords: chords.slice(0, cut), lyrics: lyrics.slice(0, cut) });
    const space = lyrics[cut] === ' ' && chords[cut] === ' ' ? 1 : 0;
    chords = chords.slice(cut + space);
    lyrics = lyrics.slice(cut + space);
  }
  if (lyrics) rows.push({ chords, lyrics });
  return rows;
}

/** Sem um espaço livre na linha, só resta cortar a palavra na largura. */
function breakPoint(chords: string, lyrics: string, columns: number): number {
  for (let index = columns; index > 0; index -= 1) {
    if (lyrics[index] === ' ' && chords[index] === ' ') return index;
  }
  return columns;
}

export function printable(text: string) {
  return text.normalize('NFC').replaceAll('♯', '#').replaceAll('♭', 'b').replaceAll('\t', '    ');
}
