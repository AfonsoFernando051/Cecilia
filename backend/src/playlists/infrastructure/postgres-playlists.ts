import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { PlaylistRepository, StoredPlaylist } from '../application/ports';

const COLUMNS = `playlist.id, playlist.owner_id AS "ownerId", playlist.name, playlist.revision,
  playlist.updated_at AS "updatedAt",
  (SELECT COALESCE(jsonb_object_agg(song_id, jsonb_build_object('key', sound_key, 'capo', capo)), '{}'::jsonb)
   FROM playlist_songs WHERE playlist_id = playlist.id AND sound_key IS NOT NULL) AS arrangements,
  COALESCE(ARRAY(SELECT song_id FROM playlist_songs WHERE playlist_id = playlist.id
                 ORDER BY position), '{}') AS "songIds"`;

interface Row {
  id: string;
  ownerId: string;
  name: string;
  revision: number;
  updatedAt: Date;
  songIds: string[];
  arrangements: NonNullable<StoredPlaylist['arrangements']>;
}

const toStored = (row: Row): StoredPlaylist => ({ ...row, updatedAt: row.updatedAt.toISOString() });

@Injectable()
export class PostgresPlaylists implements PlaylistRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async listOf(ownerId: string): Promise<StoredPlaylist[]> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM playlists playlist
       WHERE playlist.owner_id = $1 ORDER BY playlist.updated_at DESC, playlist.id`,
      [ownerId],
    );
    return rows.map(toStored);
  }

  async lockOwner(ownerId: string): Promise<void> {
    // A mesma conta passa uma de cada vez; a trava termina com a transação.
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 37))', [ownerId]);
  }

  async count(ownerId: string): Promise<number> {
    const { rows } = await this.db.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM playlists WHERE owner_id = $1',
      [ownerId],
    );
    return rows[0]?.total ?? 0;
  }

  async find(playlistId: string, ownerId: string, lock?: 'write'): Promise<StoredPlaylist | null> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM playlists playlist
       WHERE playlist.id = $1 AND playlist.owner_id = $2 ${lock ? 'FOR UPDATE' : ''}`,
      [playlistId, ownerId],
    );
    return rows[0] ? toStored(rows[0]) : null;
  }

  async insert(
    playlist: { id: string; ownerId: string; name: string },
    now: Date,
  ): Promise<StoredPlaylist> {
    await this.db.query(
      `INSERT INTO playlists (id, owner_id, name, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4)`,
      [playlist.id, playlist.ownerId, playlist.name, now],
    );
    return { ...playlist, revision: 1, songIds: [], updatedAt: now.toISOString() };
  }

  async replace(
    playlistId: string,
    change: {
      arrangements?: StoredPlaylist['arrangements'];
      name: string;
      songIds: readonly string[];
    },
    now: Date,
  ): Promise<StoredPlaylist> {
    await this.db.query('DELETE FROM playlist_songs WHERE playlist_id = $1', [playlistId]);
    await this.db.query(
      `INSERT INTO playlist_songs (playlist_id, song_id, position, sound_key, capo)
       SELECT $1, song_id, position - 1, $3::jsonb -> song_id::text ->> 'key',
              ($3::jsonb -> song_id::text ->> 'capo')::smallint
       FROM unnest($2::uuid[]) WITH ORDINALITY AS entry (song_id, position)`,
      [playlistId, [...change.songIds], JSON.stringify(change.arrangements ?? {})],
    );
    const { rows } = await this.db.query<Row>(
      `UPDATE playlists playlist SET name = $2, revision = revision + 1, updated_at = $3
       WHERE playlist.id = $1
       RETURNING ${COLUMNS}`,
      [playlistId, change.name, now],
    );
    if (!rows[0]) throw new Error('Playlist could not be updated');
    return toStored(rows[0]);
  }

  async delete(playlistId: string): Promise<void> {
    await this.db.query('DELETE FROM playlists WHERE id = $1', [playlistId]);
  }

  async deleteAllOf(ownerId: string): Promise<void> {
    await this.db.query('DELETE FROM playlists WHERE owner_id = $1', [ownerId]);
  }
}
