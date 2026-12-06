import type { MinistryEvent } from '@missa/domain';
import type { Queryable } from '../database/database';

export interface EventFields {
  readonly title: string;
  readonly startsAt: string;
  readonly timezone: string;
  readonly location: string;
}

export interface NewEvent extends EventFields {
  readonly ministryId: string;
  readonly type: MinistryEvent['type'];
}

/** Campos a gravar, com o vínculo ao cadastro de locais. */
export type Linked<Fields extends EventFields> = Fields & { readonly locationId: string | null };

const COLUMNS = `id, ministry_id AS "ministryId", type, title, starts_at AS "startsAt",
  timezone, location, status, version`;

interface EventRow extends Omit<MinistryEvent, 'startsAt'> {
  readonly startsAt: Date;
}

async function select(
  db: Queryable,
  sql: string,
  values: readonly unknown[],
): Promise<MinistryEvent[]> {
  const { rows } = await db.query<EventRow>(sql, values);
  return rows.map((row) => ({ ...row, startsAt: row.startsAt.toISOString() }));
}

export const listEvents = (db: Queryable, ministryId: string) =>
  select(db, `SELECT ${COLUMNS} FROM events WHERE ministry_id = $1 ORDER BY starts_at, id`, [
    ministryId,
  ]);

export async function findEvent(db: Queryable, eventId: string): Promise<MinistryEvent | null> {
  const [event] = await select(db, `SELECT ${COLUMNS} FROM events WHERE id = $1`, [eventId]);
  return event ?? null;
}

export async function insertEvent(
  db: Queryable,
  event: Linked<NewEvent>,
  createdBy: string,
): Promise<MinistryEvent> {
  const [created] = await select(
    db,
    `INSERT INTO events
       (ministry_id, type, title, starts_at, timezone, location, location_id, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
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
    ],
  );
  if (!created) throw new Error('Created event could not be loaded');
  return created;
}

/**
 * Só grava se o evento continuar agendado e na versão esperada; senão, `null`. Sem
 * `locationId`, o vínculo atual é mantido.
 */
export async function updateScheduledEvent(
  db: Queryable,
  eventId: string,
  version: number,
  fields: Linked<EventFields>,
): Promise<MinistryEvent | null> {
  const [updated] = await select(
    db,
    `UPDATE events
     SET title = $3, starts_at = $4, timezone = $5, location = $6,
         location_id = coalesce($7, location_id), version = version + 1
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
    ],
  );
  return updated ?? null;
}

/** `null` quando já estava cancelado: o cancelamento é definitivo e acontece uma vez. */
export async function cancelScheduledEvent(
  db: Queryable,
  eventId: string,
): Promise<MinistryEvent | null> {
  const [cancelled] = await select(
    db,
    `UPDATE events SET status = 'cancelled', version = version + 1
     WHERE id = $1 AND status = 'scheduled'
     RETURNING ${COLUMNS}`,
    [eventId],
  );
  return cancelled ?? null;
}
