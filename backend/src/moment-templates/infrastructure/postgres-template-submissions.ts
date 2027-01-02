import type { TemplateSubmissionStatus } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  AuthoredSubmission,
  TemplateSubmission,
  TemplateSubmissionRepository,
} from '../application/ports';

const COLUMNS = `s.id, s.template_id AS "templateId", s.type, s.name, s.description, s.moments,
                 s.status, s.reason, s.submitted_at AS "submittedAt"`;
const ORDER = { pending: 's.submitted_at, s.id', approved: 'lower(s.name), s.id' } as const;

type Stored<Submission extends TemplateSubmission> = Omit<Submission, 'submittedAt'> & {
  submittedAt: Date;
};

const toSubmission = (row: Stored<TemplateSubmission>): TemplateSubmission => ({
  ...row,
  submittedAt: row.submittedAt.toISOString(),
});

@Injectable()
export class PostgresTemplateSubmissions implements TemplateSubmissionRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async ofTemplates(templateIds: readonly string[]): Promise<TemplateSubmission[]> {
    const { rows } = await this.db.query<Stored<TemplateSubmission>>(
      `SELECT ${COLUMNS} FROM moment_template_submissions s
       WHERE s.template_id = ANY($1::uuid[]) ORDER BY s.submitted_at DESC, s.id`,
      [templateIds],
    );
    return rows.map(toSubmission);
  }

  async withStatus(status: 'pending' | 'approved'): Promise<AuthoredSubmission[]> {
    const { rows } = await this.db.query<Stored<AuthoredSubmission>>(
      `SELECT ${COLUMNS}, t.owner_id AS "authorId"
       FROM moment_template_submissions s LEFT JOIN moment_templates t ON t.id = s.template_id
       WHERE s.status = $1 ORDER BY ${ORDER[status]}`,
      [status],
    );
    return rows.map((row) => ({ ...toSubmission(row), authorId: row.authorId }));
  }

  async countPendingOf(ownerId: string): Promise<number> {
    const { rows } = await this.db.query<{ total: number }>(
      `SELECT count(*)::int AS total
       FROM moment_template_submissions s JOIN moment_templates t ON t.id = s.template_id
       WHERE t.owner_id = $1 AND s.status = 'pending'`,
      [ownerId],
    );
    return rows[0]?.total ?? 0;
  }

  async insert(submission: TemplateSubmission): Promise<void> {
    const { id, templateId, type, name, description, moments, status, reason, submittedAt } =
      submission;
    await this.db.query(
      `INSERT INTO moment_template_submissions
         (id, template_id, type, name, description, moments, status, reason, submitted_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, templateId, type, name, description, moments, status, reason, submittedAt],
    );
  }

  async lock(submissionId: string): Promise<TemplateSubmission | null> {
    await this.db.query(
      `SELECT 1 FROM moment_templates
       WHERE id = (SELECT template_id FROM moment_template_submissions WHERE id = $1)
       FOR UPDATE`,
      [submissionId],
    );
    // Lido só depois da trava: o autor pode ter cancelado enquanto se esperava.
    const { rows } = await this.db.query<Stored<TemplateSubmission>>(
      `SELECT ${COLUMNS} FROM moment_template_submissions s WHERE s.id = $1 FOR UPDATE`,
      [submissionId],
    );
    return rows[0] ? toSubmission(rows[0]) : null;
  }

  async setStatus(
    submissionId: string,
    status: TemplateSubmissionStatus,
    reason: string | null,
  ): Promise<void> {
    await this.db.query(
      'UPDATE moment_template_submissions SET status = $2, reason = $3 WHERE id = $1',
      [submissionId, status, reason],
    );
  }

  async names(submissionIds: readonly string[]): Promise<Map<string, string>> {
    const { rows } = await this.db.query<{ id: string; name: string }>(
      'SELECT id, name FROM moment_template_submissions WHERE id = ANY($1::uuid[])',
      [submissionIds],
    );
    return new Map(rows.map(({ id, name }) => [id, name]));
  }

  async releaseApprovedOf(ownerId: string): Promise<void> {
    // Travados em ordem, como faz quem modera: uma decisão em curso termina antes.
    await this.db.query(
      'SELECT 1 FROM moment_templates WHERE owner_id = $1 ORDER BY id FOR UPDATE',
      [ownerId],
    );
    await this.db.query(
      `UPDATE moment_template_submissions s SET template_id = NULL
       FROM moment_templates t
       WHERE t.id = s.template_id AND t.owner_id = $1 AND s.status = 'approved'`,
      [ownerId],
    );
  }
}
