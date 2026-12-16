import type { MinistryEvent, Occurrence } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  OccurrenceFields,
  OccurrenceRepository,
  StoredOccurrence,
} from '../application/ports';
import { EVENT_COLUMNS, eventOf, type EventRow } from './postgres-events';

interface OccurrenceRow extends EventRow {
  readonly date: string;
  readonly detached: boolean;
}

/** As ocorrências das repetições, que são eventos comuns com a data da regra (ADR-043). */
@Injectable()
export class PostgresOccurrences implements OccurrenceRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async insertMissing(
    recurrenceId: string,
    occurrences: readonly Occurrence[],
  ): Promise<MinistryEvent[]> {
    if (occurrences.length === 0) return [];
    const { rows } = await this.db.query<EventRow>(
      `INSERT INTO events
         (ministry_id, type, title, starts_at, timezone, location, location_id, created_by,
          recurrence_id, recurrence_date)
       SELECT r.ministry_id, r.type, r.title, o.starts_at, r.timezone, r.location, r.location_id,
              r.created_by, r.id, o.day
       FROM event_recurrences r, unnest($2::date[], $3::timestamptz[]) AS o (day, starts_at)
       WHERE r.id = $1
       ON CONFLICT (recurrence_id, recurrence_date) DO NOTHING
       RETURNING ${EVENT_COLUMNS}`,
      [recurrenceId, occurrences.map(({ date }) => date), occurrences.map((o) => o.startsAt)],
    );
    return rows.map(eventOf).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  }

  async lockFrom(recurrenceId: string, fromDate: string): Promise<StoredOccurrence[]> {
    const { rows } = await this.db.query<OccurrenceRow>(
      `SELECT ${EVENT_COLUMNS}, to_char(recurrence_date, 'YYYY-MM-DD') AS date,
              recurrence_detached AS detached
       FROM events WHERE recurrence_id = $1 AND recurrence_date >= $2
       ORDER BY recurrence_date FOR UPDATE`,
      [recurrenceId, fromDate],
    );
    return rows.map(({ date, detached, ...event }) => ({ event: eventOf(event), date, detached }));
  }

  async reattach(eventId: string, recurrenceId: string, fields?: OccurrenceFields): Promise<void> {
    if (!fields) {
      await this.db.query(
        'UPDATE events SET recurrence_id = $2, version = version + 1 WHERE id = $1',
        [eventId, recurrenceId],
      );
      return;
    }
    await this.db.query(
      `UPDATE events
       SET recurrence_id = $2, title = $3, starts_at = $4, timezone = $5, location = $6,
           location_id = $7, version = version + 1
       WHERE id = $1`,
      [
        eventId,
        recurrenceId,
        fields.title,
        fields.startsAt,
        fields.timezone,
        fields.location,
        fields.locationId,
      ],
    );
  }

  async release(eventIds: readonly string[]): Promise<void> {
    if (eventIds.length === 0) return;
    await this.db.query(
      `UPDATE events
       SET recurrence_id = NULL, recurrence_date = NULL, recurrence_detached = false,
           version = version + 1
       WHERE id = ANY($1::uuid[])`,
      [eventIds],
    );
  }

  async remove(eventIds: readonly string[]): Promise<void> {
    if (eventIds.length === 0) return;
    // Os links de repertório saem em cascata; o repertório vazio já saiu antes (ADR-043).
    await this.db.query('DELETE FROM events WHERE id = ANY($1::uuid[])', [eventIds]);
  }
}
