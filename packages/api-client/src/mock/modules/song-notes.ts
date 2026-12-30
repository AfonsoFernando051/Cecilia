import { cleanSongNote } from '@missa/domain';
import { ApiError } from '../../errors';
import type { SongNotesApi } from '../../ports';
import type { MockContext } from '../context';

/** As anotações particulares no servidor simulado: cada conta só alcança as suas (BR71). */
export function createSongNotesApi(ctx: MockContext): SongNotesApi {
  const own = () => {
    const { songNotes } = ctx.db();
    const { id } = ctx.requireUser();
    const notes = songNotes.get(id) ?? new Map<string, string>();
    songNotes.set(id, notes);
    return notes;
  };
  return {
    async list() {
      await ctx.simulate();
      return [...own()].map(([songId, text]) => ({ songId, text }));
    },
    async save(songId, written) {
      await ctx.simulate();
      const text = cleanSongNote(written);
      const notes = own();
      if (!text) throw new ApiError('validation', 'empty-note');
      if (!ctx.db().songs.some(({ song }) => song.id === songId && song.status === 'published')) {
        throw new ApiError('not_found');
      }
      notes.set(songId, text);
      return { songId, text };
    },
    async remove(songId) {
      await ctx.simulate();
      own().delete(songId);
    },
  };
}
