import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { NewPushSubscription, PushSubscriptionRepository } from '../application/ports';

@Injectable()
export class PostgresPushSubscriptions implements PushSubscriptionRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  /** Dois comandos: o caso de uso os põe numa transação. */
  async register({ id, userId, sessionId, platform, token }: NewPushSubscription): Promise<void> {
    await this.db.query(
      `DELETE FROM push_subscriptions
       WHERE session_id = $1 AND NOT (platform = $2 AND token = $3)`,
      [sessionId, platform, token],
    );
    // O mesmo aparelho, inscrito antes noutra sessão, passa para esta.
    await this.db.query(
      `INSERT INTO push_subscriptions (id, user_id, session_id, platform, token)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (platform, token) DO UPDATE SET
         id = EXCLUDED.id, user_id = EXCLUDED.user_id, session_id = EXCLUDED.session_id,
         created_at = now(), last_used_at = NULL`,
      [id, userId, sessionId, platform, token],
    );
  }

  async hasDevice(sessionId: string): Promise<boolean> {
    const { rowCount } = await this.db.query(
      'SELECT 1 FROM push_subscriptions WHERE session_id = $1',
      [sessionId],
    );
    return rowCount === 1;
  }

  async removeOfSession(sessionId: string): Promise<void> {
    await this.db.query('DELETE FROM push_subscriptions WHERE session_id = $1', [sessionId]);
  }

  async removeOfEndedSessions(): Promise<void> {
    await this.db.query(
      `DELETE FROM push_subscriptions subscription
       USING auth_sessions session
       WHERE session.id = subscription.session_id
         AND (session.revoked_at IS NOT NULL OR session.expires_at <= now())`,
      [],
    );
  }

  async remove(subscriptionId: string): Promise<void> {
    await this.db.query('DELETE FROM push_subscriptions WHERE id = $1', [subscriptionId]);
  }

  async markUsed(subscriptionId: string): Promise<void> {
    await this.db.query('UPDATE push_subscriptions SET last_used_at = now() WHERE id = $1', [
      subscriptionId,
    ]);
  }
}
