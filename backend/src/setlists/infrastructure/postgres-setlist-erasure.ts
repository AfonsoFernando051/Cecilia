import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { SetlistErasure } from '../application/setlists-of-space';

@Injectable()
export class PostgresSetlistErasure implements SetlistErasure {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async eraseOf(eventIds: readonly string[]): Promise<void> {
    const ids = [...eventIds];
    await this.db.query(
      `DELETE FROM setlist_revision_items WHERE revision_id IN
         (SELECT id FROM setlist_revisions WHERE event_id = ANY($1::uuid[]))`,
      [ids],
    );
    for (const table of ['setlist_revisions', 'setlist_draft_items', 'setlists']) {
      await this.db.query(`DELETE FROM ${table} WHERE event_id = ANY($1::uuid[])`, [ids]);
    }
  }
}
