import { Injectable } from '@nestjs/common';
import type { Queryable } from '../database/database';

export interface VersionReference {
  readonly songId: string;
  /** Versão e música publicadas: pode entrar num repertório (RF08, BR12). */
  readonly publishable: boolean;
}

export interface VersionContent {
  readonly songTitle: string;
  readonly originalKey: string;
  readonly chordPro: string;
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

  /** Conteúdo que ainda pode ser entregue: o de músicas retiradas fica de fora (BR12). */
  async contents(db: Queryable, versionIds: readonly string[]) {
    const { rows } = await db.query<VersionContent & { versionId: string }>(
      `SELECT version.id AS "versionId", song.title AS "songTitle",
              version.original_key AS "originalKey", version.chordpro AS "chordPro"
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       WHERE version.id = ANY ($1::uuid[])
         AND version.status = 'published' AND song.status = 'published'`,
      [[...new Set(versionIds)]],
    );
    return new Map<string, VersionContent>(
      rows.map(({ versionId, ...content }) => [versionId, content]),
    );
  }
}
