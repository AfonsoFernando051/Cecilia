import { songChords } from '../song-chords';
import type { Song } from '../types';
import { chordDiagram, type ChordDiagram } from './chord-diagram';

export interface SongChordDiagram {
  /** O acorde como está escrito na cifra exibida. */
  readonly name: string;
  readonly diagram: ChordDiagram;
}

/** Desenhos dos acordes da música, cada um uma vez, na ordem em que aparecem. */
export function songChordDiagrams(song: Song): readonly SongChordDiagram[] {
  return songChords(song).flatMap(({ text, chord }) => {
    const diagram = chordDiagram(chord);
    return diagram ? [{ name: text, diagram }] : [];
  });
}
