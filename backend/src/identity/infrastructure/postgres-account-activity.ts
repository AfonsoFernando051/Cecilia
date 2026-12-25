import type { Queryable } from '../../database/database';

/** Quando as contas nasceram e quais são da equipe, para o relatório de uso (BR57): sem nome nem e-mail. */
export class PostgresAccountActivity {
  constructor(
    private readonly db: Queryable,
    /** Em minúsculas. */
    private readonly testEmails: readonly string[],
  ) {}

  async signUps(): Promise<Array<{ accountId: string; at: string | null }>> {
    const { rows } = await this.db.query<{ accountId: string; at: Date | null }>(
      `SELECT id AS "accountId", created_at AS at FROM users
       WHERE auth_issuer <> 'deleted'
         AND NOT EXISTS (SELECT 1 FROM account_deletions WHERE user_id = users.id)`,
      [],
    );
    return rows.map(({ accountId, at }) => ({ accountId, at: at?.toISOString() ?? null }));
  }

  async teamAccountIds(): Promise<Set<string>> {
    const { rows } = await this.db.query<{ id: string }>(
      `SELECT id FROM users
       WHERE is_admin OR is_moderator OR lower(email) = ANY ($1::text[])`,
      [this.testEmails],
    );
    return new Set(rows.map(({ id }) => id));
  }
}
