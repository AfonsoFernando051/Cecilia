import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  DeviceState,
  NewPushSubscription,
  PushSubscriptionRepository,
} from '../application/ports';

type BrowserSubscription = Extract<NewPushSubscription, { platform: 'web' }>;

@Injectable()
export class PostgresPushSubscriptions implements PushSubscriptionRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  /** Vários comandos, como os de `renew` e `removeOfSession`: o caso de uso os põe numa transação. */
  async register(subscription: NewPushSubscription): Promise<void> {
    await this.lockSession(subscription.sessionId);
    await this.replace(subscription);
  }

  async renew(subscription: NewPushSubscription): Promise<boolean> {
    await this.lockSession(subscription.sessionId);
    if ((await this.deviceState(subscription.sessionId)) === null) return false;
    await this.replace(subscription);
    return true;
  }

  /**
   * Uma mudança por vez em cada sessão: duas abas que ativam juntas não se atropelam, e a
   * renovação em andamento não desfaz o "Desativar" da pessoa.
   */
  private async lockSession(sessionId: string): Promise<void> {
    await this.db.query('SELECT 1 FROM auth_sessions WHERE id = $1 FOR NO KEY UPDATE', [sessionId]);
  }

  private async replace(subscription: NewPushSubscription): Promise<void> {
    if (subscription.platform === 'web') return this.registerBrowser(subscription);
    const { id, userId, sessionId, platform, token } = subscription;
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
         created_at = now(), last_used_at = NULL, expired_at = NULL`,
      [id, userId, sessionId, platform, token],
    );
  }

  /** O navegador, pelo endereço: as chaves podem ter mudado numa inscrição renovada. */
  private async registerBrowser(subscription: BrowserSubscription): Promise<void> {
    const { id, userId, sessionId, endpoint, keys } = subscription;
    await this.db.query(
      `DELETE FROM push_subscriptions
       WHERE session_id = $1 AND endpoint IS DISTINCT FROM $2`,
      [sessionId, endpoint],
    );
    await this.db.query(
      `INSERT INTO push_subscriptions (id, user_id, session_id, platform, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, 'web', $4, $5, $6)
       ON CONFLICT (endpoint) DO UPDATE SET
         id = EXCLUDED.id, user_id = EXCLUDED.user_id, session_id = EXCLUDED.session_id,
         p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, created_at = now(), last_used_at = NULL,
         expired_at = NULL`,
      [id, userId, sessionId, endpoint, keys.p256dh, keys.auth],
    );
  }

  async deviceState(sessionId: string): Promise<DeviceState | null> {
    const { rows } = await this.db.query<{ expired: boolean }>(
      'SELECT expired_at IS NOT NULL AS expired FROM push_subscriptions WHERE session_id = $1',
      [sessionId],
    );
    const [device] = rows;
    if (!device) return null;
    return device.expired ? 'expired' : 'active';
  }

  async removeOfSession(sessionId: string): Promise<void> {
    await this.lockSession(sessionId);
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

  async markExpired(subscriptionId: string): Promise<void> {
    await this.db.query('UPDATE push_subscriptions SET expired_at = now() WHERE id = $1', [
      subscriptionId,
    ]);
  }

  async markUsed(subscriptionId: string): Promise<void> {
    await this.db.query('UPDATE push_subscriptions SET last_used_at = now() WHERE id = $1', [
      subscriptionId,
    ]);
  }
}
