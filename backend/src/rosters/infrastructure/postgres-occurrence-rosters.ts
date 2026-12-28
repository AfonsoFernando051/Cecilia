import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

/** Responde ao módulo de eventos se uma ocorrência tem alguém escalado (BR43, ADR-054). */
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
}
