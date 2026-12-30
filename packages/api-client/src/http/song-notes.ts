import type { SongNote } from '@missa/domain';
import type { SongNotesApi } from '../ports';
import { requester, type Send } from './http';
import { listOf, record, text } from './responses';

function parseNote(value: unknown): SongNote {
  const note = record(value);
  return { songId: text(note.songId), text: text(note.text) };
}

const notePath = (songId: string) => `/me/song-notes/${encodeURIComponent(songId)}`;

/** Os lembretes particulares no modo real (BR72, ADR-058). */
export function createHttpSongNotesApi(send: Send): SongNotesApi {
  const ask = requester(send);
  return {
    list: () => ask('/me/song-notes', listOf(parseNote)),
    save: (songId, written) =>
      ask(notePath(songId), parseNote, { method: 'PUT', body: { text: written } }),
    remove: (songId) => ask(notePath(songId), () => undefined, { method: 'DELETE' }, 204),
  };
}
