import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  AuditLog,
  AuditRecord,
  TemplateAuditLog,
  TemplateDecision,
} from '../application/ports';

const HISTORY_LIMIT = 100;

@Injectable()
export class PostgresAuditLog implements AuditLog, TemplateAuditLog {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async record(entry: Omit<AuditRecord, 'id' | 'occurredAt'>): Promise<void> {
    await this.db.query(
      `INSERT INTO audit_events (actor_id, action, song_id, version_id, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [entry.actorId, entry.action, entry.songId, entry.versionId, entry.note],
    );
  }

  async recent(): Promise<AuditRecord[]> {
    const { rows } = await this.db.query<AuditRecord>(
      `SELECT id, actor_id AS "actorId", action, song_id AS "songId", version_id AS "versionId",
              note, occurred_at AS "occurredAt"
       FROM audit_events WHERE song_id IS NOT NULL
       ORDER BY occurred_at DESC, id LIMIT $1`,
      [HISTORY_LIMIT],
    );
    return rows;
  }

  async recordTemplate(decision: Omit<TemplateDecision, 'id' | 'occurredAt'>): Promise<void> {
    await this.db.query(
      `INSERT INTO audit_events (actor_id, action, template_submission_id, note)
       VALUES ($1, $2, $3, $4)`,
      [decision.actorId, decision.action, decision.submissionId, decision.note],
    );
  }

  async recentTemplates(): Promise<TemplateDecision[]> {
    const { rows } = await this.db.query<TemplateDecision>(
      `SELECT id, actor_id AS "actorId", action, template_submission_id AS "submissionId",
              note, occurred_at AS "occurredAt"
       FROM audit_events WHERE template_submission_id IS NOT NULL
       ORDER BY occurred_at DESC, id LIMIT $1`,
      [HISTORY_LIMIT],
    );
    return rows;
  }
}
