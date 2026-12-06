import { permissionsOf } from '@missa/domain';
import type { SetlistVersionReference, StoredPermissions, VersionPermissions } from '@missa/domain';
import { Injectable } from '@nestjs/common';
import type { Queryable } from '../database/database';

export interface VersionContent {
  readonly songTitle: string;
  readonly originalKey: string;
  readonly chordPro: string;
  readonly permissions: VersionPermissions;
  /** Último dia da autorização (AAAA-MM-DD); `null` sem prazo ou sem registro. */
  readonly grantExpiresOn: string | null;
}

/** A autorização de cada versão, lida junto com ela; `granted` é falso sem registro. */
const GRANT_COLUMNS = `rights.version_id IS NOT NULL AS granted,
  coalesce(rights.transposition_allowed, false) AS transposition,
  coalesce(rights.offline_allowed, false) AS offline,
  coalesce(rights.pdf_export_allowed, false) AS "pdfExport",
  to_char(rights.expires_on, 'YYYY-MM-DD') AS "expiresOn"`;
const GRANT_JOIN = 'LEFT JOIN rights_records rights ON rights.version_id = version.id';

type GrantRow = StoredPermissions & { readonly granted: boolean };

/** A data a que a validade das autorizações se refere (AAAA-MM-DD, em UTC). */
const todayUtc = () => new Date().toISOString().slice(0, 10);

const permissionsOfRow = ({ granted, ...stored }: GrantRow) =>
  permissionsOf(granted ? stored : null, todayUtc());

/** O que outros módulos precisam saber das versões que referenciam. */
@Injectable()
export class CatalogReferences {
  async versions(db: Queryable, versionIds: readonly string[]) {
    const { rows } = await db.query<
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
    return new Map<string, SetlistVersionReference>(
      rows.map(({ versionId, songId, publishable, originalKey, ...grant }) => [
        versionId,
        { songId, publishable, originalKey, permissions: permissionsOfRow(grant) },
      ]),
    );
  }

  /** Conteúdo que ainda pode ser entregue: o de músicas retiradas fica de fora (BR12). */
  async contents(db: Queryable, versionIds: readonly string[]) {
    const { rows } = await db.query<
      GrantRow & { versionId: string; songTitle: string; originalKey: string; chordPro: string }
    >(
      `SELECT version.id AS "versionId", song.title AS "songTitle",
              version.original_key AS "originalKey", version.chordpro AS "chordPro",
              ${GRANT_COLUMNS}
       FROM song_versions version JOIN songs song ON song.id = version.song_id
       ${GRANT_JOIN}
       WHERE version.id = ANY ($1::uuid[])
         AND version.status = 'published' AND song.status = 'published'`,
      [[...new Set(versionIds)]],
    );
    return new Map<string, VersionContent>(
      rows.map(({ versionId, songTitle, originalKey, chordPro, ...grant }) => [
        versionId,
        {
          songTitle,
          originalKey,
          chordPro,
          permissions: permissionsOfRow(grant),
          grantExpiresOn: grant.granted ? grant.expiresOn : null,
        },
      ]),
    );
  }
}
