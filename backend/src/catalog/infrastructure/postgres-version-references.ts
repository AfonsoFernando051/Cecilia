import type { SongLinks, StoredPermissions } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  StoredContent,
  StoredGrant,
  StoredReference,
  VersionReferenceRepository,
} from '../application/ports';

/** A autorização de cada versão, lida junto com ela; `granted` é falso sem registro. */
const GRANT_COLUMNS = `rights.version_id IS NOT NULL AS granted,
  coalesce(rights.transposition_allowed, false) AS transposition,
  coalesce(rights.offline_allowed, false) AS offline,
  coalesce(rights.pdf_export_allowed, false) AS "pdfExport",
  to_char(rights.expires_on, 'YYYY-MM-DD') AS "expiresOn"`;
const GRANT_JOIN = 'LEFT JOIN rights_records rights ON rights.version_id = version.id';

type GrantRow = StoredPermissions & { readonly granted: boolean };

const grantOf = ({ granted, ...stored }: GrantRow): StoredGrant => (granted ? stored : null);

@Injectable()
export class PostgresVersionReferences implements VersionReferenceRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async references(versionIds: readonly string[]): Promise<StoredReference[]> {
    const { rows } = await this.db.query<
      GrantRow & { versionId: string; songId: string; publishable: boolean; originalKey: string }
    >(
      `SELECT version.id AS "versionId", version.song_id AS "songId",
              version.status = 'published' AND song.status = 'published' AS publishable,
              version.original_key AS "originalKey", ${GRANT_COLUMNS}
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       ${GRANT_JOIN}
       WHERE version.id = ANY ($1::uuid[])`,
      [[...new Set(versionIds)]],
    );
    return rows.map(({ versionId, songId, publishable, originalKey, ...grant }) => ({
      versionId,
      songId,
      publishable,
      originalKey,
      grant: grantOf(grant),
    }));
  }

  async publishedContents(versionIds: readonly string[]): Promise<StoredContent[]> {
    const { rows } = await this.db.query<
      GrantRow &
        SongLinks & {
          versionId: string;
          songTitle: string;
          attribution: string | null;
          originalKey: string;
          chordPro: string;
        }
    >(
      `SELECT version.id AS "versionId", song.title AS "songTitle", rights.attribution,
              version.original_key AS "originalKey", version.chordpro AS "chordPro",
              song.youtube_url AS youtube, song.spotify_url AS spotify,
              ${GRANT_COLUMNS}
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       ${GRANT_JOIN}
       WHERE version.id = ANY ($1::uuid[])
         AND version.status = 'published' AND song.status = 'published'`,
      [[...new Set(versionIds)]],
    );
    return rows.map(
      ({
        versionId,
        songTitle,
        attribution,
        originalKey,
        chordPro,
        youtube,
        spotify,
        ...grant
      }) => ({
        versionId,
        songTitle,
        attribution,
        originalKey,
        chordPro,
        links: { youtube, spotify },
        grant: grantOf(grant),
      }),
    );
  }
}
