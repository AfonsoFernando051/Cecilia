import type { MomentTemplate } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { MomentTemplateRepository } from '../application/ports';

const COLUMNS = 'id, type, name, description, moments, revision, updated_at AS "updatedAt"';

type Row = Omit<MomentTemplate, 'updatedAt'> & { updatedAt: Date };

const toTemplate = (row: Row): MomentTemplate => ({
  ...row,
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class PostgresMomentTemplates implements MomentTemplateRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async listOf(ownerId: string): Promise<MomentTemplate[]> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM moment_templates
       WHERE owner_id = $1 ORDER BY updated_at DESC, id`,
      [ownerId],
    );
    return rows.map(toTemplate);
  }

  async lockOwner(ownerId: string): Promise<void> {
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 59))', [ownerId]);
  }

  async count(ownerId: string): Promise<number> {
    const { rows } = await this.db.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM moment_templates WHERE owner_id = $1',
      [ownerId],
    );
    return rows[0]?.total ?? 0;
  }

  async find(templateId: string, ownerId: string, lock?: 'write'): Promise<MomentTemplate | null> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM moment_templates
       WHERE id = $1 AND owner_id = $2 ${lock ? 'FOR UPDATE' : ''}`,
      [templateId, ownerId],
    );
    return rows[0] ? toTemplate(rows[0]) : null;
  }

  async insert(template: MomentTemplate, ownerId: string): Promise<void> {
    const { id, type, name, description, moments, revision, updatedAt } = template;
    await this.db.query(
      `INSERT INTO moment_templates
         (id, owner_id, type, name, description, moments, revision, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
      [id, ownerId, type, name, description, moments, revision, updatedAt],
    );
  }

  async replace(template: MomentTemplate): Promise<void> {
    const { id, name, description, moments, revision, updatedAt } = template;
    await this.db.query(
      `UPDATE moment_templates
       SET name = $2, description = $3, moments = $4, revision = $5, updated_at = $6
       WHERE id = $1`,
      [id, name, description, moments, revision, updatedAt],
    );
  }

  async delete(templateId: string): Promise<void> {
    await this.db.query('DELETE FROM moment_templates WHERE id = $1', [templateId]);
  }

  async deleteAllOf(ownerId: string): Promise<void> {
    await this.db.query('DELETE FROM moment_templates WHERE owner_id = $1', [ownerId]);
  }
}
