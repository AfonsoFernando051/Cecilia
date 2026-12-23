import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

/** Os eventos e locais de um espaço pessoal que deixa de existir (ADR-028). */
@Injectable()
export class PostgresEventsOfSpace {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async idsOf(ministryId: string): Promise<string[]> {
    const { rows } = await this.db.query<{ id: string }>(
      'SELECT id FROM events WHERE ministry_id = $1',
      [ministryId],
    );
    return rows.map((row) => row.id);
  }

  async erase(spaceId: string): Promise<void> {
    // Os eventos apontam para as repetições, e as duas para os locais: saem nessa ordem.
    await this.db.query('DELETE FROM events WHERE ministry_id = $1', [spaceId]);
    await this.db.query('DELETE FROM event_recurrences WHERE ministry_id = $1', [spaceId]);
    await this.db.query('DELETE FROM locations WHERE ministry_id = $1', [spaceId]);
  }
}
