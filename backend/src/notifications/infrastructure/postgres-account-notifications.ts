import { Inject, Injectable } from '@nestjs/common';
import { Database, type Queryable } from '../../database/database';

/** Participa da transação de eliminação. A conta vazia e os eventos coletivos sobrevivem. */
@Injectable()
export class PostgresAccountNotifications {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async erase(userId: string): Promise<void> {
    await this.db.query('DELETE FROM push_subscriptions WHERE user_id = $1', [userId]);
    await this.db.query('DELETE FROM notification_deliveries WHERE user_id = $1', [userId]);
    await this.db.query('DELETE FROM notification_preferences WHERE user_id = $1', [userId]);
    await this.db.query('DELETE FROM signup_notices WHERE recipient_id = $1 OR user_id = $1', [
      userId,
    ]);
    await this.db.query('DELETE FROM signup_digests WHERE recipient_id = $1', [userId]);
    await this.db.query('DELETE FROM signup_notice_preferences WHERE user_id = $1', [userId]);
  }
}
