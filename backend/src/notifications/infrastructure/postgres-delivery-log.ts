import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { Delivery, DeliveryLog } from '../application/ports';

@Injectable()
export class PostgresDeliveryLog implements DeliveryLog {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  /** A chave primária decide entre duas máquinas: só uma grava o mesmo aviso. */
  async claim({ userId, eventId, kind, dueAt }: Delivery): Promise<boolean> {
    const { rowCount } = await this.db.query(
      `INSERT INTO notification_deliveries (user_id, event_id, kind, due_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [userId, eventId, kind, dueAt],
    );
    return rowCount === 1;
  }
}
