import { formatChord, transposeChord } from './chord';
import { semitonesBetween, spellingForKey } from './key';
import type { ChordSymbol, Line, MusicalKey, Song, Spelling } from './types';

interface TransposeOptions {
  readonly from: MusicalKey;
  readonly to: MusicalKey;
}

function transposeSymbol(symbol: ChordSymbol, semitones: number, spelling: Spelling): ChordSymbol {
  if (symbol.kind === 'annotation') return symbol;
  const chord = transposeChord(symbol.chord, semitones);
  return { kind: 'chord', chord, text: formatChord(chord, spelling) };
}

function transposeLine(line: Line, semitones: number, spelling: Spelling): Line {
  if (line.kind !== 'lyrics') return line;
  return {
    kind: 'lyrics',
    segments: line.segments.map((segment) => ({
      lyric: segment.lyric,
      chord: segment.chord && transposeSymbol(segment.chord, semitones, spelling),
    })),
  };
}

/**
 * Transpõe todos os acordes da tonalidade `from` para `to`, com a grafia de `to`.
 * Letras, anotações, metadados e diagnósticos não mudam. Mesma tonalidade devolve a cifra original.
 */
export function transposeSong(song: Song, { from, to }: TransposeOptions): Song {
  const semitones = semitonesBetween(from, to);
  if (semitones === 0) return song;
  const spelling = spellingForKey(to);
  return {
    ...song,
    sections: song.sections.map((section) => ({
      ...section,
      lines: section.lines.map((line) => transposeLine(line, semitones, spelling)),
    })),
  };
}
