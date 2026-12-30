import { songChords } from '../song-chords';
import type { Song } from '../types';
import { bassDiagram, type BassDiagram, type BassInstrument } from './bass-diagram';

export interface SongBassDiagram {
  /** O acorde como está escrito na cifra exibida. */
  readonly name: string;
  readonly diagram: BassDiagram;
}

/** Desenhos dos acordes da música no baixo, cada um uma vez, na ordem em que aparecem. */
export function songBassDiagrams(
  song: Song,
  instrument: BassInstrument,
): readonly SongBassDiagram[] {
  return songChords(song).map(({ text, chord }) => ({
    name: text,
    diagram: bassDiagram(chord, instrument),
  }));
}
