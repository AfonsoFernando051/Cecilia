import type { SongNote } from '@missa/domain';

/** O campo da anotação particular no item do pacote; ausente na música sem anotação (BR71). */
export function personalNoteOf(notes: readonly SongNote[]) {
  const bySong = new Map(notes.map(({ songId, text }) => [songId, text]));
  return (songId: string): { personalNote?: string } => {
    const personalNote = bySong.get(songId);
    return personalNote === undefined ? {} : { personalNote };
  };
}
