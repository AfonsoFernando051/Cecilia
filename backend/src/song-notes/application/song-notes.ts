import { cleanSongNote, type SongNote } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { AvailableSongs, SongNoteRepository } from './ports';

/** O lembrete particular de cada pessoa numa música (BR71, ADR-058): só ela o lê ou muda. */
export class SongNotes {
  constructor(
    private readonly notes: SongNoteRepository,
    private readonly songs: AvailableSongs,
  ) {}

  listOf(userId: string): Promise<SongNote[]> {
    return this.notes.listOf(userId);
  }

  async save(userId: string, songId: string, written: string): Promise<SongNote> {
    const text = cleanSongNote(written);
    if (!text) throw new ApplicationError('invalid', 'empty-note');
    if (!(await this.songs.has(songId))) throw new ApplicationError('not-found');
    const note = { songId, text };
    await this.notes.save(userId, note);
    return note;
  }

  /** Tirar o que já não existe não muda nada; vale também para música retirada. */
  remove(userId: string, songId: string): Promise<void> {
    return this.notes.remove(userId, songId);
  }

  eraseOf(userId: string): Promise<void> {
    return this.notes.eraseOf(userId);
  }
}
