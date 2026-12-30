import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

// Os momentos ainda sem música já são trabalho de alguém (BR76).
const HAS_CONTENT = `(cardinality(s.draft_moments) > 0
  OR EXISTS (SELECT 1 FROM setlist_draft_items i WHERE i.event_id = s.event_id)
  OR EXISTS (SELECT 1 FROM setlist_revisions r WHERE r.event_id = s.event_id))`;

/**
 * Responde ao módulo de eventos se uma ocorrência tem repertório, para a repetição saber o que pode
 * apagar (ADR-043). Uma ocorrência não divide datas: o repertório dela é guardado no próprio ID.
 */
@Injectable()
export class PostgresOccurrenceSetlists {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async withSetlist(eventIds: readonly string[]): Promise<ReadonlySet<string>> {
    if (eventIds.length === 0) return new Set();
    const { rows } = await this.db.query<{ eventId: string }>(
      `SELECT s.event_id AS "eventId" FROM setlists s
       WHERE s.event_id = ANY($1::uuid[]) AND ${HAS_CONTENT}`,
      [eventIds],
    );
    return new Set(rows.map((row) => row.eventId));
  }

  async discardEmpty(eventIds: readonly string[]): Promise<void> {
    if (eventIds.length === 0) return;
    await this.db.query(
      `DELETE FROM setlists s WHERE s.event_id = ANY($1::uuid[]) AND NOT ${HAS_CONTENT}`,
      [eventIds],
    );
  }
}
