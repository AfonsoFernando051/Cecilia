import type { Song } from '../types';
import { chordDiagram, type ChordDiagram } from './chord-diagram';

export interface SongChordDiagram {
  /** O acorde como está escrito na cifra exibida. */
  readonly name: string;
  readonly diagram: ChordDiagram;
}

/** Desenhos dos acordes da música, cada um uma vez, na ordem em que aparecem. */
export function songChordDiagrams(song: Song): readonly SongChordDiagram[] {
  const diagrams = new Map<string, SongChordDiagram>();
  for (const section of song.sections) {
    for (const line of section.lines) {
      if (line.kind !== 'lyrics') continue;
      for (const { chord } of line.segments) {
        if (chord?.kind !== 'chord' || diagrams.has(chord.text)) continue;
        const diagram = chordDiagram(chord.chord);
        if (diagram) diagrams.set(chord.text, { name: chord.text, diagram });
      }
    }
  }
  return [...diagrams.values()];
}
