import type { PublicSong } from '@missa/api-client';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { PublicListSearch, PublicSongRepository } from '../application/ports';

/** `search_text` junta título e artista sem acento nem maiúscula: é o que reconhece a repetida. */
const LISTED = `SELECT DISTINCT ON (search_text) search_text, title, artist,
    sheet.original_key AS "originalKey"
  FROM songs
  JOIN LATERAL (
    SELECT version.original_key FROM song_versions version
    WHERE version.song_id = songs.id AND version.status = 'published'
    ORDER BY version.revision DESC LIMIT 1
  ) sheet ON true
  WHERE status = 'published'
    AND ($1::text IS NULL OR $1 = ANY (moments))
    AND ($2::text IS NULL OR $2 = ANY (seasons))
  ORDER BY search_text, main_song_id IS NOT NULL, id`;

@Injectable()
export class PostgresPublicSongs implements PublicSongRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async publicTags() {
    const { rows } = await this.db.query<{ moments: string[]; seasons: string[] }>(
      `SELECT
         ARRAY(SELECT DISTINCT unnest(moments) FROM songs WHERE status = 'published') AS moments,
         ARRAY(SELECT DISTINCT unnest(seasons) FROM songs WHERE status = 'published') AS seasons`,
      [],
    );
    return rows[0] ?? { moments: [], seasons: [] };
  }

  async publicList({ filter, limit, offset }: PublicListSearch) {
    const tags = [
      'moment' in filter ? filter.moment : null,
      'season' in filter ? filter.season : null,
    ];
    const counted = await this.db.query<{ total: number }>(
      `SELECT count(*)::integer AS total FROM (${LISTED}) listed`,
      tags,
    );
    const { rows } = await this.db.query<PublicSong>(
      `SELECT title, artist, "originalKey" FROM (${LISTED}) listed
       ORDER BY search_text LIMIT $3 OFFSET $4`,
      [...tags, limit, offset],
    );
    return { items: rows, total: counted.rows[0]?.total ?? 0 };
  }
}
