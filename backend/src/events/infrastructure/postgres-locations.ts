import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { EventLocation, LocationRepository } from '../application/ports';

const MAX_SUGGESTIONS = 8;

@Injectable()
export class PostgresLocations implements LocationRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async findOrCreate(ministryId: string, name: string): Promise<EventLocation> {
    await this.db.query(
      `INSERT INTO locations (ministry_id, name) VALUES ($1, $2)
       ON CONFLICT (ministry_id, search_key) DO NOTHING`,
      [ministryId, name],
    );
    const { rows } = await this.db.query<EventLocation>(
      'SELECT id, name FROM locations WHERE ministry_id = $1 AND search_key = location_key($2)',
      [ministryId, name],
    );
    if (!rows[0]) throw new Error('Event location could not be loaded');
    return rows[0];
  }

  async search(ministryId: string, search: string): Promise<EventLocation[]> {
    const { rows } = await this.db.query<EventLocation>(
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
}
