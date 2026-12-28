import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  EventGuestRepository,
  HostedSeries,
  NewGuestLink,
  StoredGuestLink,
} from '../application/ports';
import { EVENT_COLUMNS, eventOf, type EventRow } from './postgres-events';

@Injectable()
export class PostgresEventGuests implements EventGuestRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async insertLink(link: NewGuestLink): Promise<void> {
    await this.db.query(
      `INSERT INTO event_guest_links (event_id, series_id, ministry_id, code_hash, created_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [link.eventId, link.seriesId, link.ministryId, link.codeHash, link.createdBy],
    );
  }

  async countLinks({ seriesId, ministryId }: HostedSeries): Promise<number> {
    const { rows } = await this.db.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM event_guest_links
       WHERE series_id = $1 AND ministry_id = $2`,
      [seriesId, ministryId],
    );
    return rows[0]?.total ?? 0;
  }

  async removeLinks({ seriesId, ministryId }: HostedSeries): Promise<void> {
    await this.db.query('DELETE FROM event_guest_links WHERE series_id = $1 AND ministry_id = $2', [
      seriesId,
      ministryId,
    ]);
  }

  async linkByCodeHash(codeHash: string): Promise<StoredGuestLink | null> {
    const { rows } = await this.db.query<StoredGuestLink>(
      `SELECT event_id AS "eventId", ministry_id AS "ministryId", created_at AS "createdAt"
       FROM event_guest_links WHERE code_hash = $1`,
      [codeHash],
    );
    return rows[0] ?? null;
  }

  async isGuest({ seriesId, ministryId }: HostedSeries, userId: string): Promise<boolean> {
    const { rows } = await this.db.query(
      `SELECT 1 FROM event_guests
       WHERE series_id = $1 AND ministry_id = $2 AND user_id = $3 AND removed_at IS NULL`,
      [seriesId, ministryId, userId],
    );
    return rows.length > 0;
  }

  async removedAt({ seriesId, ministryId }: HostedSeries, userId: string): Promise<Date | null> {
    const { rows } = await this.db.query<{ removedAt: Date | null }>(
      `SELECT removed_at AS "removedAt" FROM event_guests
       WHERE series_id = $1 AND ministry_id = $2 AND user_id = $3`,
      [seriesId, ministryId, userId],
    );
    return rows[0]?.removedAt ?? null;
  }

  async admit({ seriesId, ministryId }: HostedSeries, userId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO event_guests (series_id, ministry_id, user_id) VALUES ($1, $2, $3)
       ON CONFLICT (series_id, user_id) DO UPDATE
         SET ministry_id = EXCLUDED.ministry_id, joined_at = EXCLUDED.joined_at, removed_at = NULL
         WHERE event_guests.removed_at IS NOT NULL
            OR event_guests.ministry_id <> EXCLUDED.ministry_id`,
      [seriesId, ministryId, userId],
    );
  }

  async leave({ seriesId, ministryId }: HostedSeries, userId: string): Promise<void> {
    // Quem foi tirado não apaga, saindo, o registro que segura os links antigos.
    await this.db.query(
      `DELETE FROM event_guests
       WHERE series_id = $1 AND ministry_id = $2 AND user_id = $3 AND removed_at IS NULL`,
      [seriesId, ministryId, userId],
    );
  }

  async markRemoved({ seriesId, ministryId }: HostedSeries, userId: string): Promise<void> {
    await this.db.query(
      `UPDATE event_guests SET removed_at = clock_timestamp()
       WHERE series_id = $1 AND ministry_id = $2 AND user_id = $3 AND removed_at IS NULL`,
      [seriesId, ministryId, userId],
    );
  }

  async guestsOf({ seriesId, ministryId }: HostedSeries) {
    const { rows } = await this.db.query<{ userId: string; displayName: string }>(
      `SELECT guest.user_id AS "userId", account.display_name AS "displayName"
       FROM event_guests guest JOIN users account ON account.id = guest.user_id
       WHERE guest.series_id = $1 AND guest.ministry_id = $2 AND guest.removed_at IS NULL
       ORDER BY account.display_name, guest.user_id`,
      [seriesId, ministryId],
    );
    return rows;
  }

  async eventsOf(userId: string) {
    const { rows } = await this.db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE (coalesce(series_id, id), ministry_id) IN (
         SELECT guest.series_id, guest.ministry_id FROM event_guests guest
         WHERE guest.user_id = $1 AND guest.removed_at IS NULL)
       ORDER BY starts_at, id`,
      [userId],
    );
    return rows.map(eventOf);
  }

  async withGuests(eventIds: readonly string[]): Promise<ReadonlySet<string>> {
    const { rows } = await this.db.query<{ id: string }>(
      `SELECT series_id AS id FROM event_guests
       WHERE series_id = ANY ($1::uuid[]) AND removed_at IS NULL
       UNION SELECT series_id FROM event_guest_links WHERE series_id = ANY ($1::uuid[])`,
      [eventIds],
    );
    return new Set(rows.map(({ id }) => id));
  }

  async eraseOf(userId: string): Promise<void> {
    await this.db.query('DELETE FROM event_guests WHERE user_id = $1', [userId]);
    await this.db.query('UPDATE event_guest_links SET created_by = NULL WHERE created_by = $1', [
      userId,
    ]);
  }
}
