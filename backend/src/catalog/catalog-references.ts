import { Injectable } from '@nestjs/common';
import type { Queryable } from '../database/database';

export interface VersionReference {
  readonly songId: string;
  /** Versão e música publicadas: pode entrar num repertório (RF08, BR12). */
  readonly publishable: boolean;
}

/** O que outros módulos precisam saber das versões que referenciam. */
@Injectable()
export class CatalogReferences {
  async versions(db: Queryable, versionIds: readonly string[]) {
    const { rows } = await db.query<VersionReference & { versionId: string }>(
      `SELECT version.id AS "versionId", version.song_id AS "songId",
              version.status = 'published' AND song.status = 'published' AS publishable
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       WHERE version.id = ANY ($1::uuid[])`,
      [[...new Set(versionIds)]],
    );
    return new Map<string, VersionReference>(
      rows.map(({ versionId, songId, publishable }) => [versionId, { songId, publishable }]),
    );
  }
}
