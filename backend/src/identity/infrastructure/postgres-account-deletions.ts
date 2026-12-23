import { interfaceMessages } from '@missa/i18n';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { AccountDeletionRepository, CancelOutcome } from '../application/ports';

/** Nome que fica no registro vazio, no lugar do nome da pessoa. */
const ERASED_NAME = interfaceMessages.server.erasedAccount;

/** O pedido de exclusão e os dados pessoais que este módulo guarda (ADR-022). */
@Injectable()
export class PostgresAccountDeletions implements AccountDeletionRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async passwordHashOf(userId: string): Promise<string | null> {
    const { rows } = await this.db.query<{ passwordHash: string | null }>(
      'SELECT password_hash AS "passwordHash" FROM user_credentials WHERE user_id = $1',
      [userId],
    );
    return rows[0]?.passwordHash ?? null;
  }

  async lockAccount(userId: string): Promise<void> {
    // `NO KEY`: não impede quem só referencia a conta, como um convite sendo aceito.
    await this.db.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
  }

  async schedule(userId: string, graceDays: number): Promise<Date> {
    const { rows } = await this.db.query<{ purgeAfter: Date }>(
      `INSERT INTO account_deletions AS pending (user_id, purge_after)
       VALUES ($1, now() + make_interval(days => $2))
       ON CONFLICT (user_id) DO UPDATE SET user_id = pending.user_id
       RETURNING purge_after AS "purgeAfter"`,
      [userId, graceDays],
    );
    if (!rows[0]) throw new Error('Account deletion could not be recorded');
    return rows[0].purgeAfter;
  }

  async cancel(userId: string): Promise<CancelOutcome> {
    const { rows } = await this.db.query<{ late: boolean }>(
      `SELECT purged_at IS NOT NULL OR purge_after <= now() AS late
       FROM account_deletions WHERE user_id = $1`,
      [userId],
    );
    if (!rows[0]) return 'nothing-pending';
    if (rows[0].late) return 'too-late';
    await this.db.query('DELETE FROM account_deletions WHERE user_id = $1', [userId]);
    return 'cancelled';
  }

  async dueAccounts(): Promise<string[]> {
    const { rows } = await this.db.query<{ userId: string }>(
      `SELECT user_id AS "userId" FROM account_deletions
       WHERE purged_at IS NULL AND purge_after <= now()
       ORDER BY purge_after`,
      [],
    );
    return rows.map((row) => row.userId);
  }

  async claimDue(userId: string): Promise<boolean> {
    // Outra instância pode ter eliminado a conta enquanto esta esperava a trava.
    const { rows } = await this.db.query(
      `SELECT 1 FROM account_deletions
       WHERE user_id = $1 AND purged_at IS NULL AND purge_after <= now()`,
      [userId],
    );
    return rows.length > 0;
  }

  async erase(userId: string): Promise<void> {
    // Links antes da credencial, na mesma ordem da troca de senha.
    await this.db.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
    await this.db.query('DELETE FROM user_credentials WHERE user_id = $1', [userId]);
    await this.db.query('DELETE FROM user_google_links WHERE user_id = $1', [userId]);
    await this.db.query(
      `UPDATE users SET display_name = $2, email = '', auth_issuer = 'deleted',
                        auth_subject = id::text, is_moderator = false, is_admin = false
       WHERE id = $1`,
      [userId, ERASED_NAME],
    );
    await this.db.query('UPDATE account_deletions SET purged_at = now() WHERE user_id = $1', [
      userId,
    ]);
  }
}
