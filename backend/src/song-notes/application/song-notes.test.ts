import type { SongNote } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { refusalOf } from '../../kernel/application/fakes';
import type { SongNoteRepository } from './ports';
import { SongNotes } from './song-notes';

class InMemoryNotes implements SongNoteRepository {
  private readonly notes = new Map<string, Map<string, string>>();
  async listOf(userId: string): Promise<SongNote[]> {
    return [...(this.notes.get(userId) ?? [])].map(([songId, text]) => ({ songId, text }));
  }
  async save(userId: string, { songId, text }: SongNote) {
    this.notes.set(userId, new Map(this.notes.get(userId)).set(songId, text));
  }
  async remove(userId: string, songId: string) {
    this.notes.get(userId)?.delete(songId);
  }
  async eraseOf(userId: string) {
    this.notes.delete(userId);
  }
}

const notesOf = () =>
  new SongNotes(new InMemoryNotes(), { has: async (songId) => songId !== 'gone' });

describe('SongNotes (BR72)', () => {
  it('keeps one note per song, only for who wrote it', async () => {
    const notes = notesOf();
    await notes.save('ana', 'song-1', 'capo na 2');
    await notes.save('ana', 'song-1', '  nota longa\nno fim ');

    expect(await notes.listOf('ana')).toEqual([{ songId: 'song-1', text: 'nota longa\nno fim' }]);
    expect(await notes.listOf('bia')).toEqual([]);
  });

  it('refuses an empty note and a song out of the Library', async () => {
    const notes = notesOf();

    expect(await refusalOf(notes.save('ana', 'song-1', '   '))).toMatchObject({
      kind: 'invalid',
      code: 'empty-note',
    });
    expect(await refusalOf(notes.save('ana', 'gone', 'x'))).toMatchObject({ kind: 'not-found' });
  });

  it('removes a note, also when there is none', async () => {
    const notes = notesOf();
    await notes.save('ana', 'song-1', 'x');
    await notes.remove('ana', 'song-1');
    await notes.remove('ana', 'song-1');

    expect(await notes.listOf('ana')).toEqual([]);
  });

  it('erases only the notes of the account', async () => {
    const notes = notesOf();
    await notes.save('ana', 'song-1', 'x');
    await notes.save('bia', 'song-1', 'y');
    await notes.eraseOf('ana');

    expect(await notes.listOf('ana')).toEqual([]);
    expect(await notes.listOf('bia')).toHaveLength(1);
  });
});
