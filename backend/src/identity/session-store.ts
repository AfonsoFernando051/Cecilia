import type { RefreshState, User } from '@missa/domain';
import type { Queryable } from '../database/database';
import type { SessionClaims } from './access-tokens';

/** Prazo sem uso: cada renovação o reinicia. */
export const SESSION_IDLE_DAYS = 30;

export async function insertSession(
  tx: Queryable,
  userId: string,
  csrfHash: string | null,
): Promise<string> {
  const { rows } = await tx.query<{ id: string }>(
    `INSERT INTO auth_sessions (user_id, csrf_hash, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3)) RETURNING id`,
    [userId, csrfHash, SESSION_IDLE_DAYS],
  );
  if (!rows[0]) throw new Error('Created session could not be loaded');
  return rows[0].id;
}

export async function insertRefreshToken(tx: Queryable, sessionId: string, tokenHash: string) {
  await tx.query('INSERT INTO auth_refresh_tokens (token_hash, session_id) VALUES ($1, $2)', [
    tokenHash,
    sessionId,
  ]);
}

export interface ActiveSession {
  readonly user: User;
  readonly csrfHash: string | null;
}

/** A conta da sessão, enquanto ela não foi encerrada nem venceu. */
export async function findActiveSession(
  db: Queryable,
  { userId, sessionId }: SessionClaims,
): Promise<ActiveSession | null> {
  const { rows } = await db.query<User & { csrfHash: string | null }>(
    `SELECT users.id, users.display_name AS "displayName", users.email,
            users.is_moderator AS "isModerator", session.csrf_hash AS "csrfHash"
     FROM auth_sessions session
     JOIN users ON users.id = session.user_id
     WHERE session.id = $1 AND users.id = $2
       AND session.revoked_at IS NULL AND session.expires_at > now()`,
    [sessionId, userId],
  );
  if (!rows[0]) return null;
  const { csrfHash, ...user } = rows[0];
  return { user, csrfHash };
}

export interface PresentedSecret extends RefreshState, SessionClaims {
  /** Relógio do banco, o mesmo que gravou os instantes comparados. */
  readonly now: Date;
}

/**
 * Trava a sessão dona do segredo, para que renovações simultâneas entrem em fila, e só
 * então lê se o segredo já foi usado.
 */
export async function lockSessionOfSecret(
  tx: Queryable,
  tokenHash: string,
): Promise<PresentedSecret | null> {
  const locked = await tx.query<{
    sessionId: string;
    userId: string;
    sessionExpiresAt: Date;
    sessionRevokedAt: Date | null;
  }>(
    `SELECT id AS "sessionId", user_id AS "userId", expires_at AS "sessionExpiresAt",
            revoked_at AS "sessionRevokedAt"
     FROM auth_sessions
     WHERE id = (SELECT session_id FROM auth_refresh_tokens WHERE token_hash = $1)
     FOR UPDATE`,
    [tokenHash],
  );
  const session = locked.rows[0];
  if (!session) return null;
  const secret = await tx.query<{ usedAt: Date | null; now: Date }>(
    `SELECT used_at AS "usedAt", clock_timestamp() AS now
     FROM auth_refresh_tokens WHERE token_hash = $1`,
    [tokenHash],
  );
  return secret.rows[0] ? { ...session, ...secret.rows[0] } : null;
}

/** Marca o segredo como trocado, grava o sucessor e reinicia o prazo de inatividade. */
export async function replaceSecret(
  tx: Queryable,
  sessionId: string,
  tokenHash: string,
  successorHash: string,
) {
  await tx.query(
    'UPDATE auth_refresh_tokens SET used_at = clock_timestamp() WHERE token_hash = $1',
    [tokenHash],
  );
  await insertRefreshToken(tx, sessionId, successorHash);
  await tx.query(
    'UPDATE auth_sessions SET expires_at = now() + make_interval(days => $2) WHERE id = $1',
    [sessionId, SESSION_IDLE_DAYS],
  );
}

export type RevocationReason = 'logout' | 'reuse' | 'password-reset';

export async function revokeSession(db: Queryable, sessionId: string, reason: RevocationReason) {
  await db.query(
    `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = $2
     WHERE id = $1 AND revoked_at IS NULL`,
    [sessionId, reason],
  );
}

export async function revokeSessionsOf(db: Queryable, userId: string, reason: RevocationReason) {
  await db.query(
    `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = $2
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId, reason],
  );
}

export async function findSessionOfSecret(
  db: Queryable,
  tokenHash: string,
): Promise<{ sessionId: string; csrfHash: string | null } | null> {
  const { rows } = await db.query<{ sessionId: string; csrfHash: string | null }>(
    `SELECT session.id AS "sessionId", session.csrf_hash AS "csrfHash"
     FROM auth_refresh_tokens token
     JOIN auth_sessions session ON session.id = token.session_id
     WHERE token.token_hash = $1`,
    [tokenHash],
  );
  return rows[0] ?? null;
}
