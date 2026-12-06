import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { PasswordResetRepository } from '../application/ports';
import { RESET_VALID_MINUTES } from '../application/session-policy';

@Injectable()
export class PostgresPasswordResets implements PasswordResetRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async lockAccountByEmail(email: string): Promise<string | null> {
    const { rows } = await this.db.query<{ userId: string }>(
      'SELECT user_id AS "userId" FROM user_credentials WHERE email = $1 FOR UPDATE',
      [email],
    );
    return rows[0]?.userId ?? null;
  }

  async insertToken(userId: string, tokenHash: string): Promise<void> {
    await this.db.query(
      `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
       VALUES ($1, $2, now() + make_interval(mins => $3))`,
      [tokenHash, userId, RESET_VALID_MINUTES],
    );
  }

  async discardTokens(userId: string): Promise<void> {
    await this.db.query(
      'UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL',
      [userId],
    );
  }

  async isUsable(tokenHash: string): Promise<boolean> {
    const { rowCount } = await this.db.query(
      `SELECT 1 FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
      [tokenHash],
    );
    return rowCount === 1;
  }

  async consume(tokenHash: string): Promise<string | null> {
    const { rows } = await this.db.query<{ userId: string }>(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING user_id AS "userId"`,
      [tokenHash],
    );
    return rows[0]?.userId ?? null;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.db.query(
      'UPDATE user_credentials SET password_hash = $2, updated_at = now() WHERE user_id = $1',
      [userId, passwordHash],
    );
  }
}
