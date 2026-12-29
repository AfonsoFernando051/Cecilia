import type { ChordSymbol, Song } from './types';

export type WrittenChord = Extract<ChordSymbol, { kind: 'chord' }>;

/** Acordes da música, cada um uma vez, na ordem em que aparecem; as anotações ficam de fora. */
export function songChords(song: Song): readonly WrittenChord[] {
  const chords = new Map<string, WrittenChord>();
  for (const section of song.sections) {
    for (const line of section.lines) {
      if (line.kind !== 'lyrics') continue;
      for (const { chord } of line.segments) {
        if (chord?.kind === 'chord' && !chords.has(chord.text)) chords.set(chord.text, chord);
      }
    }
  }
  return [...chords.values()];
}
