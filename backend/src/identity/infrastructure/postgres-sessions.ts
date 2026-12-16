import type { User } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  ActiveSession,
  PresentedSecret,
  RevocationReason,
  SessionClaims,
  SessionOfSecret,
  SessionRepository,
} from '../application/ports';
import { SESSION_IDLE_DAYS } from '../application/session-policy';

@Injectable()
export class PostgresSessions implements SessionRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async insert(userId: string, csrfHash: string | null): Promise<string> {
    const { rows } = await this.db.query<{ id: string }>(
      `INSERT INTO auth_sessions (user_id, csrf_hash, expires_at)
       VALUES ($1, $2, now() + make_interval(days => $3)) RETURNING id`,
      [userId, csrfHash, SESSION_IDLE_DAYS],
    );
    if (!rows[0]) throw new Error('Created session could not be loaded');
    return rows[0].id;
  }

  async insertRefreshToken(sessionId: string, tokenHash: string): Promise<void> {
    await this.db.query(
      'INSERT INTO auth_refresh_tokens (token_hash, session_id) VALUES ($1, $2)',
      [tokenHash, sessionId],
    );
  }

  async findActive({ userId, sessionId }: SessionClaims): Promise<ActiveSession | null> {
    const { rows } = await this.db.query<User & { csrfHash: string | null }>(
      `SELECT users.id, users.display_name AS "displayName", users.email,
              users.is_moderator AS "isModerator", users.is_admin AS "isAdmin",
              session.csrf_hash AS "csrfHash"
       FROM auth_sessions session
       JOIN users ON users.id = session.user_id
       WHERE session.id = $1 AND users.id = $2
         AND session.revoked_at IS NULL AND session.expires_at > now()`,
      [sessionId, userId],
    );
    if (!rows[0]) return null;
    const { csrfHash, ...user } = rows[0];
    return { sessionId, user, csrfHash };
  }

  async lockOfSecret(tokenHash: string): Promise<PresentedSecret | null> {
    const locked = await this.db.query<{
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
    const secret = await this.db.query<{
      usedAt: Date | null;
      now: Date;
      accountDeleted: boolean;
    }>(
      `SELECT used_at AS "usedAt", clock_timestamp() AS now,
              EXISTS (SELECT 1 FROM auth_sessions revoked
                      JOIN account_deletions deletion ON deletion.user_id = revoked.user_id
                      WHERE revoked.id = token.session_id
                        AND revoked.revoked_reason = 'account-deletion') AS "accountDeleted"
       FROM auth_refresh_tokens token WHERE token_hash = $1`,
      [tokenHash],
    );
    return secret.rows[0] ? { ...session, ...secret.rows[0] } : null;
  }

  async replaceSecret(sessionId: string, tokenHash: string, successorHash: string): Promise<void> {
    await this.db.query(
      'UPDATE auth_refresh_tokens SET used_at = clock_timestamp() WHERE token_hash = $1',
      [tokenHash],
    );
    await this.insertRefreshToken(sessionId, successorHash);
    await this.db.query(
      'UPDATE auth_sessions SET expires_at = now() + make_interval(days => $2) WHERE id = $1',
      [sessionId, SESSION_IDLE_DAYS],
    );
  }

  async revoke(sessionId: string, reason: RevocationReason): Promise<void> {
    await this.db.query(
      `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = $2
       WHERE id = $1 AND revoked_at IS NULL`,
      [sessionId, reason],
    );
  }

  async revokeAllOf(userId: string, reason: RevocationReason): Promise<void> {
    await this.db.query(
      `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = $2
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId, reason],
    );
  }

  async findOfSecret(tokenHash: string): Promise<SessionOfSecret | null> {
    const { rows } = await this.db.query<{ sessionId: string; csrfHash: string | null }>(
      `SELECT session.id AS "sessionId", session.csrf_hash AS "csrfHash"
       FROM auth_refresh_tokens token
       JOIN auth_sessions session ON session.id = token.session_id
       WHERE token.token_hash = $1`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }
}
