import type { SongNote } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { SongNoteRepository } from '../application/ports';

@Injectable()
export class PostgresSongNotes implements SongNoteRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async listOf(userId: string): Promise<SongNote[]> {
    const { rows } = await this.db.query<SongNote>(
      'SELECT song_id AS "songId", text FROM song_notes WHERE user_id = $1 ORDER BY song_id',
      [userId],
    );
    return rows;
  }

  async save(userId: string, { songId, text }: SongNote): Promise<void> {
    await this.db.query(
      `INSERT INTO song_notes (user_id, song_id, text) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, song_id) DO UPDATE SET text = EXCLUDED.text, updated_at = now()`,
      [userId, songId, text],
    );
  }

  async remove(userId: string, songId: string): Promise<void> {
    await this.db.query('DELETE FROM song_notes WHERE user_id = $1 AND song_id = $2', [
      userId,
      songId,
    ]);
  }

  async eraseOf(userId: string): Promise<void> {
    await this.db.query('DELETE FROM song_notes WHERE user_id = $1', [userId]);
  }
}
