import type { RosterAnswer, RosterFunction } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { RosterAssignment, RosterRepository, StoredRosterEntry } from '../application/ports';

@Injectable()
export class PostgresRosters implements RosterRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async entriesOf(eventId: string): Promise<StoredRosterEntry[]> {
    const { rows } = await this.db.query<StoredRosterEntry>(
      `SELECT user_id AS "userId", functions, custom_functions AS "customFunctions", answer, reason
       FROM roster_entries WHERE event_id = $1`,
      [eventId],
    );
    return rows;
  }

  async assign({ eventId, userId, assignedBy, functions, customFunctions }: RosterAssignment) {
    await this.db.query(
      `INSERT INTO roster_entries (event_id, user_id, functions, custom_functions, assigned_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (event_id, user_id) DO UPDATE
         SET functions = EXCLUDED.functions, custom_functions = EXCLUDED.custom_functions`,
      [eventId, userId, functions, customFunctions, assignedBy],
    );
  }

  async remove(eventId: string, userId: string): Promise<void> {
    await this.db.query('DELETE FROM roster_entries WHERE event_id = $1 AND user_id = $2', [
      eventId,
      userId,
    ]);
  }

  /** Repetir a mesma resposta não muda o instante dela, que é o do aviso (BR60). */
  async answer(eventId: string, userId: string, answer: RosterAnswer, reason: string | null) {
    const { rowCount } = await this.db.query(
      `UPDATE roster_entries
       SET answered_at = CASE WHEN answer = $3 THEN answered_at ELSE now() END,
           answer = $3, reason = $4
       WHERE event_id = $1 AND user_id = $2`,
      [eventId, userId, answer, reason],
    );
    return rowCount === 1;
  }

  async customFunctionsBy(userId: string): Promise<string[]> {
    const { rows } = await this.db.query<{ name: string }>(
      `SELECT DISTINCT unnest(custom_functions) AS name FROM roster_entries
       WHERE assigned_by = $1 ORDER BY name LIMIT 30`,
      [userId],
    );
    return rows.map(({ name }) => name);
  }

  async unansweredOf(userId: string) {
    const { rows } = await this.db.query<{
      eventId: string;
      functions: RosterFunction[];
      customFunctions: string[];
    }>(
      `SELECT event_id AS "eventId", functions, custom_functions AS "customFunctions"
       FROM roster_entries WHERE user_id = $1 AND answer = 'pending'`,
      [userId],
    );
    return rows;
  }

  async functionsInSeries(userId: string, seriesId: string): Promise<RosterFunction[]> {
    const { rows } = await this.db.query<{ name: RosterFunction }>(
      `SELECT DISTINCT unnest(entry.functions) AS name
       FROM roster_entries entry JOIN events event ON event.id = entry.event_id
       WHERE entry.user_id = $1 AND entry.answer <> 'not_going'
         AND (event.id = $2 OR event.series_id = $2)
       ORDER BY name`,
      [userId, seriesId],
    );
    return rows.map(({ name }) => name);
  }

  /** O retiro termina no último dia dele, contado inteiro; os outros eventos, quando começam. */
  async forgetReasons(until: Date): Promise<void> {
    await this.db.query(
      `UPDATE roster_entries entry SET reason = NULL
       FROM events event
       WHERE event.id = entry.event_id AND entry.reason IS NOT NULL
         AND coalesce((event.end_date + 1)::timestamp AT TIME ZONE event.timezone, event.starts_at)
           <= $1`,
      [until],
    );
  }

  async eraseOf(userId: string): Promise<void> {
    await this.db.query('DELETE FROM roster_entries WHERE user_id = $1', [userId]);
    await this.db.query('UPDATE roster_entries SET assigned_by = NULL WHERE assigned_by = $1', [
      userId,
    ]);
  }
}
