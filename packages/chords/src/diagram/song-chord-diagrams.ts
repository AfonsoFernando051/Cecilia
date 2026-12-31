import { songChords } from '../song-chords';
import type { Chord, Song } from '../types';
import { chordShapes, type ChordDiagram } from './chord-shapes';
import { chosenShapeIndex, type ChosenShapes } from './chosen-shapes';

export interface SongChordDiagram {
  /** O acorde como está escrito na cifra exibida. */
  readonly name: string;
  readonly chord: Chord;
  readonly diagram: ChordDiagram;
  /** Qual das formas do acorde está no desenho, a partir de 1. */
  readonly shapeNumber: number;
  readonly shapeCount: number;
}

/** Desenhos dos acordes da música, cada um uma vez, na ordem em que aparecem. */
export function songChordDiagrams(
  song: Song,
  chosen: ChosenShapes = {},
): readonly SongChordDiagram[] {
  return songChords(song).flatMap(({ text, chord }) => {
    const shapes = chordShapes(chord);
    const index = chosenShapeIndex(chord, shapes, chosen);
    const diagram = shapes[index];
    if (!diagram) return [];
    return [{ name: text, chord, diagram, shapeNumber: index + 1, shapeCount: shapes.length }];
  });
}
