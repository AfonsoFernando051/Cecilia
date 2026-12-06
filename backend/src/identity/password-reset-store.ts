import type { Queryable } from '../database/database';

export const RESET_VALID_MINUTES = 30;

/** Segura a credencial para que pedidos simultâneos não deixem dois links válidos. */
export async function lockAccountByEmail(tx: Queryable, email: string): Promise<string | null> {
  const { rows } = await tx.query<{ userId: string }>(
    'SELECT user_id AS "userId" FROM user_credentials WHERE email = $1 FOR UPDATE',
    [email],
  );
  return rows[0]?.userId ?? null;
}

export async function insertResetToken(tx: Queryable, userId: string, tokenHash: string) {
  await tx.query(
    `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(mins => $3))`,
    [tokenHash, userId, RESET_VALID_MINUTES],
  );
}

export async function discardResetTokens(tx: Queryable, userId: string) {
  await tx.query(
    'UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL',
    [userId],
  );
}

export async function isUsableResetToken(db: Queryable, tokenHash: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `SELECT 1 FROM password_reset_tokens
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
    [tokenHash],
  );
  return rowCount === 1;
}

/** Marca o token como usado num só comando: de duas confirmações, uma o encontra livre. */
export async function consumeResetToken(tx: Queryable, tokenHash: string): Promise<string | null> {
  const { rows } = await tx.query<{ userId: string }>(
    `UPDATE password_reset_tokens SET used_at = now()
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
     RETURNING user_id AS "userId"`,
    [tokenHash],
  );
  return rows[0]?.userId ?? null;
}

export async function updatePassword(tx: Queryable, userId: string, passwordHash: string) {
  await tx.query(
    'UPDATE user_credentials SET password_hash = $2, updated_at = now() WHERE user_id = $1',
    [userId, passwordHash],
  );
}
