import type { AuditAction } from '@missa/domain';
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
  readonly evidence: string;
  readonly recordedBy: string;
}

/** A aprovação confirma exibição, distribuição e uso offline (BR05). */
export async function insertRightsRecord(tx: Queryable, rights: RightsRecord): Promise<void> {
  await tx.query(
    `INSERT INTO rights_records (version_id, evidence_ref, offline_allowed, recorded_by)
     VALUES ($1, $2, true, $3)`,
    [rights.versionId, rights.evidence, rights.recordedBy],
  );
}
