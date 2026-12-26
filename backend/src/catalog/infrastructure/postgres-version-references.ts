import type { MelodyRange, SongLinks } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  StoredContent,
  StoredCurrentVersion,
  StoredReference,
  VersionReferenceRepository,
} from '../application/ports';
import { MELODY } from './postgres-songs';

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

  async currentVersions(songIds: readonly string[]): Promise<StoredCurrentVersion[]> {
    const { rows } = await this.db.query<StoredCurrentVersion>(
      `SELECT DISTINCT ON (song.id) song.id AS "songId", version.id AS "versionId",
              song.title, song.artist, version.original_key AS "originalKey"
       FROM songs song JOIN song_versions version ON version.song_id = song.id
       WHERE song.id = ANY ($1::uuid[]) AND song.status = 'published'
         AND version.status = 'published' AND version.kind = 'complete'
       ORDER BY song.id, version.revision DESC`,
      [[...new Set(songIds)]],
    );
    return rows;
  }

  async publishedContents(versionIds: readonly string[]): Promise<StoredContent[]> {
    const { rows } = await this.db.query<
      SongLinks & {
        versionId: string;
        songTitle: string;
        originalKey: string;
        melody: MelodyRange | null;
        chordPro: string;
      }
    >(
      `SELECT version.id AS "versionId", song.title AS "songTitle",
              version.original_key AS "originalKey", version.chordpro AS "chordPro", ${MELODY},
              song.youtube_url AS youtube, song.spotify_url AS spotify
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       WHERE version.id = ANY ($1::uuid[])
         AND version.status = 'published' AND song.status = 'published'`,
      [[...new Set(versionIds)]],
    );
    return rows.map(
      ({ versionId, songTitle, originalKey, melody, chordPro, youtube, spotify }) => ({
        versionId,
        songTitle,
        originalKey,
        melody,
        chordPro,
        links: { youtube, spotify },
      }),
    );
  }
}
