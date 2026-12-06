import type { AuditAction, RightsGrant } from '@missa/domain';
import type { RecordedRights } from '@missa/api-client';
import type { Queryable } from '../database/database';

const HISTORY_LIMIT = 100;

export interface AuditRecord {
  readonly id: string;
  readonly actorId: string;
  readonly action: AuditAction;
  readonly songId: string;
  readonly versionId: string | null;
  readonly note: string;
  readonly occurredAt: Date;
}

export async function insertAudit(
  tx: Queryable,
  record: Omit<AuditRecord, 'id' | 'occurredAt'>,
): Promise<void> {
  await tx.query(
    `INSERT INTO audit_events (actor_id, action, song_id, version_id, note)
     VALUES ($1, $2, $3, $4, $5)`,
    [record.actorId, record.action, record.songId, record.versionId, record.note],
  );
}

/** Decisões mais recentes primeiro. */
export async function recentAudit(db: Queryable): Promise<AuditRecord[]> {
  const { rows } = await db.query<AuditRecord>(
    `SELECT id, actor_id AS "actorId", action, song_id AS "songId", version_id AS "versionId",
            note, occurred_at AS "occurredAt"
     FROM audit_events ORDER BY occurred_at DESC, id LIMIT $1`,
    [HISTORY_LIMIT],
  );
  return rows;
}

export interface RightsRecord {
  readonly versionId: string;
  readonly recordedBy: string;
  readonly rights: RightsGrant;
}

/** Grava a autorização completa; o banco recusa um registro novo que não esteja completo. */
export async function insertRightsRecord(tx: Queryable, record: RightsRecord): Promise<void> {
  const { rights } = record;
  await tx.query(
    `INSERT INTO rights_records
       (version_id, evidence_ref, grantor, attribution, territory, expires_on,
        offline_allowed, transposition_allowed, pdf_export_allowed, recorded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      record.versionId,
      rights.evidence,
      rights.grantor,
      rights.attribution,
      [...rights.territory],
      rights.expiresOn,
      rights.uses.offline,
      rights.uses.transposition,
      rights.uses.pdfExport,
      record.recordedBy,
    ],
  );
}

/** O registro de uma versão. Os campos novos são `null` nos registros anteriores ao modelo. */
export async function findRecordedRights(
  db: Queryable,
  versionId: string,
): Promise<RecordedRights | null> {
  const { rows } = await db.query<{
    evidence: string;
    grantor: string | null;
    attribution: string | null;
    territory: string[] | null;
    expiresOn: string | null;
    offline: boolean;
    transposition: boolean;
    pdfExport: boolean;
  }>(
    `SELECT evidence_ref AS evidence, grantor, attribution, territory,
            to_char(expires_on, 'YYYY-MM-DD') AS "expiresOn",
            offline_allowed AS offline, transposition_allowed AS transposition,
            pdf_export_allowed AS "pdfExport"
     FROM rights_records WHERE version_id = $1`,
    [versionId],
  );
  const row = rows[0];
  if (!row) return null;
  const { offline, transposition, pdfExport, ...rest } = row;
  return { ...rest, uses: { display: true, transposition, offline, pdfExport } };
}
