import type { SongLinks } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  StoredContent,
  StoredReference,
  VersionReferenceRepository,
} from '../application/ports';

@Injectable()
export class PostgresVersionReferences implements VersionReferenceRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async references(versionIds: readonly string[]): Promise<StoredReference[]> {
    const { rows } = await this.db.query<StoredReference>(
      `SELECT version.id AS "versionId", version.song_id AS "songId",
              version.status = 'published' AND song.status = 'published' AS publishable
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       WHERE version.id = ANY ($1::uuid[])`,
      [[...new Set(versionIds)]],
    );
    return rows;
  }

  async publishedContents(versionIds: readonly string[]): Promise<StoredContent[]> {
    const { rows } = await this.db.query<
      SongLinks & { versionId: string; songTitle: string; originalKey: string; chordPro: string }
    >(
      `SELECT version.id AS "versionId", song.title AS "songTitle",
              version.original_key AS "originalKey", version.chordpro AS "chordPro",
              song.youtube_url AS youtube, song.spotify_url AS spotify
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       WHERE version.id = ANY ($1::uuid[])
         AND version.status = 'published' AND song.status = 'published'`,
      [[...new Set(versionIds)]],
    );
    return rows.map(({ versionId, songTitle, originalKey, chordPro, youtube, spotify }) => ({
      versionId,
      songTitle,
      originalKey,
      chordPro,
      links: { youtube, spotify },
    }));
  }
}
