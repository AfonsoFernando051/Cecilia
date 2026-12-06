import type { Queryable } from '../database/database';

export interface EventLocation {
  readonly id: string;
  readonly name: string;
}

const MAX_SUGGESTIONS = 8;

/**
 * O local do ministério com este nome, criando-o se preciso. Numa gravação simultânea, o
 * segundo espera o primeiro confirmar e encontra o registro dele.
 */
export async function findOrCreateLocation(
  tx: Queryable,
  ministryId: string,
  name: string,
): Promise<EventLocation> {
  await tx.query(
    `INSERT INTO locations (ministry_id, name) VALUES ($1, $2)
     ON CONFLICT (ministry_id, search_key) DO NOTHING`,
    [ministryId, name],
  );
  const { rows } = await tx.query<EventLocation>(
    'SELECT id, name FROM locations WHERE ministry_id = $1 AND search_key = location_key($2)',
    [ministryId, name],
  );
  if (!rows[0]) throw new Error('Event location could not be loaded');
  return rows[0];
}

/** Locais em uso por algum evento do ministério; primeiro os que começam com o texto. */
export async function searchLocations(
  db: Queryable,
  ministryId: string,
  search: string,
): Promise<EventLocation[]> {
  const { rows } = await db.query<EventLocation>(
    `SELECT id, name FROM locations
     WHERE ministry_id = $1
       AND position(location_key($2) IN search_key) > 0
       AND EXISTS (SELECT 1 FROM events WHERE events.location_id = locations.id)
     ORDER BY starts_with(search_key, location_key($2)) DESC, search_key, id
     LIMIT $3`,
    [ministryId, search, MAX_SUGGESTIONS],
  );
  return rows;
}
