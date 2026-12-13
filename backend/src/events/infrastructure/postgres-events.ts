import type { MinistryEvent } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { EventFields, EventRepository, Linked, NewEvent } from '../application/ports';

// Data e hora vão como texto: o driver converteria `date` em instante no fuso do servidor.
const COLUMNS = `id, ministry_id AS "ministryId", created_by AS "createdBy", type, title, starts_at AS "startsAt",
  to_char(end_date, 'YYYY-MM-DD') AS "endDate", to_char(end_time, 'HH24:MI') AS "endTime",
  timezone, location, status, finished_at AS "finishedAt", version`;

const EVENT_LOCK = { read: 'FOR SHARE', write: 'FOR UPDATE' } as const;

interface EventRow extends Omit<MinistryEvent, 'startsAt' | 'finishedAt'> {
  readonly startsAt: Date;
  readonly finishedAt: Date | null;
}

async function select(
  db: Queryable,
  sql: string,
  values: readonly unknown[],
): Promise<MinistryEvent[]> {
  const { rows } = await db.query<EventRow>(sql, values);
  return rows.map((row) => ({
    ...row,
    startsAt: row.startsAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
  }));
}

@Injectable()
export class PostgresEvents implements EventRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  list(ministryId: string): Promise<MinistryEvent[]> {
    return select(
      this.db,
      `SELECT ${COLUMNS} FROM events WHERE ministry_id = $1 ORDER BY starts_at, id`,
      [ministryId],
    );
  }

  async find(eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent | null> {
    const [event] = await select(
      this.db,
      `SELECT ${COLUMNS} FROM events WHERE id = $1 ${lock ? EVENT_LOCK[lock] : ''}`,
      [eventId],
    );
    return event ?? null;
  }

  async insert(event: Linked<NewEvent>, createdBy: string): Promise<MinistryEvent> {
    const [created] = await select(
      this.db,
      `INSERT INTO events
         (ministry_id, type, title, starts_at, timezone, location, location_id, created_by,
          end_date, end_time)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING ${COLUMNS}`,
      [
        event.ministryId,
        event.type,
        event.title,
        event.startsAt,
        event.timezone,
        event.location,
        event.locationId,
        createdBy,
        event.endDate,
        event.endTime,
      ],
    );
    if (!created) throw new Error('Created event could not be loaded');
    return created;
  }

  async updateScheduled(
    eventId: string,
    version: number,
    fields: Linked<EventFields>,
  ): Promise<MinistryEvent | null> {
    const [updated] = await select(
      this.db,
      `UPDATE events
       SET title = $3, starts_at = $4, timezone = $5, location = $6,
           location_id = coalesce($7, location_id), end_date = $8, end_time = $9,
           version = version + 1
       WHERE id = $1 AND version = $2 AND status = 'scheduled'
       RETURNING ${COLUMNS}`,
      [
        eventId,
        version,
        fields.title,
        fields.startsAt,
        fields.timezone,
        fields.location,
        fields.locationId,
        fields.endDate,
        fields.endTime,
      ],
    );
    return updated ?? null;
  }

  async moveScheduled(eventId: string, version: number, ministryId: string, locationId: string) {
    const [moved] = await select(
      this.db,
      `UPDATE events SET ministry_id = $3, location_id = $4, version = version + 1
       WHERE id = $1 AND version = $2 AND status = 'scheduled'
       RETURNING ${COLUMNS}`,
      [eventId, version, ministryId, locationId],
    );
    return moved ?? null;
  }

  async finishScheduled(eventId: string, finishedAt: Date): Promise<MinistryEvent | null> {
    const [finished] = await select(
      this.db,
      `UPDATE events SET finished_at = $2, version = version + 1
       WHERE id = $1 AND status = 'scheduled' AND end_date IS NULL
       RETURNING ${COLUMNS}`,
      [eventId, finishedAt],
    );
    return finished ?? null;
  }

  async cancelScheduled(eventId: string): Promise<MinistryEvent | null> {
    const [cancelled] = await select(
      this.db,
      `UPDATE events SET status = 'cancelled', version = version + 1
       WHERE id = $1 AND status = 'scheduled'
       RETURNING ${COLUMNS}`,
      [eventId],
    );
    return cancelled ?? null;
  }
}
