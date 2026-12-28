import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

/** A escala vista pelos eventos (BR43, BR03) e pelos ministérios (BR59), sem ciclo (ADR-054). */
@Injectable()
export class PostgresOccurrenceRosters {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async withRoster(eventIds: readonly string[]): Promise<ReadonlySet<string>> {
    if (eventIds.length === 0) return new Set();
    const { rows } = await this.db.query<{ eventId: string }>(
      `SELECT DISTINCT event_id AS "eventId" FROM roster_entries WHERE event_id = ANY ($1::uuid[])`,
      [eventIds],
    );
    return new Set(rows.map(({ eventId }) => eventId));
  }

  async discard(eventIds: readonly string[]): Promise<void> {
    await this.db.query('DELETE FROM roster_entries WHERE event_id = ANY ($1::uuid[])', [eventIds]);
  }

  async discardOf(userId: string, eventIds: readonly string[]): Promise<void> {
    await this.db.query(
      'DELETE FROM roster_entries WHERE user_id = $1 AND event_id = ANY ($2::uuid[])',
      [userId, eventIds],
    );
  }
}
