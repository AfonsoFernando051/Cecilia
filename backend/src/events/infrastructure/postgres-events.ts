import { seriesIdOf, type MinistryEvent } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  DateMove,
  EventChange,
  EventDate,
  EventRepository,
  Linked,
  NewEvent,
} from '../application/ports';

// Data e hora vão como texto: o driver converteria `date` em instante no fuso do servidor.
export const EVENT_COLUMNS = `id, ministry_id AS "ministryId", coalesce(series_id, id) AS "seriesId",
  recurrence_id AS "recurrenceId", to_char(recurrence_date, 'YYYY-MM-DD') AS "recurrenceDate",
  created_by AS "createdBy", type, title, starts_at AS "startsAt",
  to_char(end_date, 'YYYY-MM-DD') AS "endDate", to_char(end_time, 'HH24:MI') AS "endTime",
  timezone, location, status, finished_at AS "finishedAt", version`;

const EVENT_LOCK = { read: 'FOR SHARE', write: 'FOR UPDATE' } as const;

export interface EventRow extends Omit<MinistryEvent, 'startsAt' | 'finishedAt'> {
  readonly startsAt: Date;
  readonly finishedAt: Date | null;
}

export const eventOf = <Row extends EventRow>(row: Row) => ({
  ...row,
  startsAt: row.startsAt.toISOString(),
  finishedAt: row.finishedAt?.toISOString() ?? null,
});

async function select(
  db: Queryable,
  sql: string,
  values: readonly unknown[],
): Promise<MinistryEvent[]> {
  const { rows } = await db.query<EventRow>(sql, values);
  return rows.map(eventOf);
}

@Injectable()
export class PostgresEvents implements EventRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  list(ministryId: string): Promise<MinistryEvent[]> {
    return select(
      this.db,
      `SELECT ${EVENT_COLUMNS} FROM events WHERE ministry_id = $1 ORDER BY starts_at, id`,
      [ministryId],
    );
  }

  async find(eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent | null> {
    if (lock === 'write') {
      // A primeira data, antes desta. O `id` e a série de uma linha nunca mudam.
      await this.db.query(
        `SELECT 1 FROM events
         WHERE id = (SELECT coalesce(series_id, id) FROM events WHERE id = $1) FOR UPDATE`,
        [eventId],
      );
    }
    const [event] = await select(
      this.db,
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 ${lock ? EVENT_LOCK[lock] : ''}`,
      [eventId],
    );
    return event ?? null;
  }

  upcoming(eventIds: readonly string[], now: Date): Promise<MinistryEvent[]> {
    return select(
      this.db,
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE id = ANY ($1::uuid[]) AND status = 'scheduled' AND starts_at > $2
       ORDER BY starts_at, id`,
      [eventIds, now],
    );
  }

  async insert(event: Linked<NewEvent>, createdBy: string): Promise<MinistryEvent> {
    const [created] = await select(
      this.db,
      `INSERT INTO events
         (ministry_id, type, title, starts_at, timezone, location, location_id, created_by,
          end_date, end_time)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING ${EVENT_COLUMNS}`,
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

  async insertDate(eventId: string, date: EventDate): Promise<MinistryEvent> {
    const [created] = await select(
      this.db,
      `INSERT INTO events
         (series_id, ministry_id, type, title, timezone, location, location_id, created_by,
          starts_at, end_date, end_time)
       SELECT coalesce(series_id, id), ministry_id, type, title, timezone, location, location_id,
              created_by, $2, $3, $4
       FROM events WHERE id = $1
       RETURNING ${EVENT_COLUMNS}`,
      [eventId, date.startsAt, date.endDate, date.endTime],
    );
    if (!created) throw new Error('Event date could not be created');
    return created;
  }

  async lockDates(seriesId: string): Promise<MinistryEvent[]> {
    // Em dois passos: quem esperou a trava da primeira lê, depois, as datas que entraram nesse meio.
    await this.find(seriesId, 'write');
    return select(
      this.db,
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 OR series_id = $1
       ORDER BY starts_at, id FOR UPDATE`,
      [seriesId],
    );
  }

  async renameOtherDates(event: MinistryEvent): Promise<void> {
    await this.db.query(
      `UPDATE events SET title = $3, version = version + 1
       WHERE (id = $1 OR series_id = $1) AND id <> $2`,
      [seriesIdOf(event), event.id, event.title],
    );
  }

  async updateScheduled(
    eventId: string,
    version: number,
    fields: EventChange,
  ): Promise<MinistryEvent | null> {
    // A ocorrência editada à parte deixa de receber as mudanças da regra (BR43).
    const [updated] = await select(
      this.db,
      `UPDATE events
       SET title = $3, starts_at = $4, timezone = $5, location = $6,
           location_id = coalesce($7, location_id), end_date = $8, end_time = $9,
           recurrence_detached = recurrence_detached OR (recurrence_id IS NOT NULL AND $10),
           type = $11,
           version = version + 1
       WHERE id = $1 AND version = $2 AND status = 'scheduled'
       RETURNING ${EVENT_COLUMNS}`,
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
        fields.detachesFromRule,
        fields.type,
      ],
    );
    return updated ?? null;
  }

  moveDates(ministryId: string, moves: readonly DateMove[]): Promise<MinistryEvent[]> {
    // Num comando só: a chave estrangeira não deixa uma data ficar para trás, nem por um instante.
    return select(
      this.db,
      `UPDATE events SET ministry_id = $1, location_id = move.place_id, version = version + 1
       FROM unnest($2::uuid[], $3::uuid[]) AS move (event_id, place_id)
       WHERE events.id = move.event_id
       RETURNING ${EVENT_COLUMNS}`,
      [ministryId, moves.map((move) => move.eventId), moves.map((move) => move.locationId)],
    );
  }

  async finishScheduled(eventId: string, finishedAt: Date): Promise<MinistryEvent | null> {
    const [finished] = await select(
      this.db,
      `UPDATE events SET finished_at = $2, version = version + 1
       WHERE id = $1 AND status = 'scheduled' AND end_date IS NULL
       RETURNING ${EVENT_COLUMNS}`,
      [eventId, finishedAt],
    );
    return finished ?? null;
  }

  async cancelScheduled(eventId: string): Promise<MinistryEvent | null> {
    const [cancelled] = await select(
      this.db,
      `UPDATE events SET status = 'cancelled', version = version + 1
       WHERE id = $1 AND status = 'scheduled'
       RETURNING ${EVENT_COLUMNS}`,
      [eventId],
    );
    return cancelled ?? null;
  }
}
