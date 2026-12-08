import type { SetlistItem, SetlistRevision } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { SetlistRepository, StoredDraft } from '../application/ports';

const ITEM_COLUMNS = `item_key AS "itemKey", song_id AS "songId",
  song_version_id AS "songVersionId", moment, moment_name AS "momentName",
  event_key AS "eventKey", reference_url AS "referenceUrl"`;

async function insertItems(
  db: Queryable,
  table: 'setlist_draft_items' | 'setlist_revision_items',
  ownerColumn: 'event_id' | 'revision_id',
  ownerId: string,
  items: readonly SetlistItem[],
) {
  for (const [position, item] of items.entries()) {
    await db.query(
      `INSERT INTO ${table}
         (${ownerColumn}, position, item_key, song_id, song_version_id, moment, event_key,
          moment_name, reference_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        ownerId,
        position,
        item.itemKey,
        item.songId,
        item.songVersionId,
        item.moment,
        item.eventKey,
        item.momentName,
        item.referenceUrl,
      ],
    );
  }
}

@Injectable()
export class PostgresSetlists implements SetlistRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async lock(eventId: string): Promise<number> {
    await this.db.query(
      'INSERT INTO setlists (event_id) VALUES ($1) ON CONFLICT (event_id) DO NOTHING',
      [eventId],
    );
    const { rows } = await this.db.query<{ draftVersion: number }>(
      'SELECT draft_version AS "draftVersion" FROM setlists WHERE event_id = $1 FOR UPDATE',
      [eventId],
    );
    if (!rows[0]) throw new Error('Setlist could not be locked');
    return rows[0].draftVersion;
  }

  async readDraft(eventId: string, canEdit: boolean): Promise<StoredDraft> {
    const { rows } = await this.db.query<{ draftVersion: number; items: SetlistItem[] }>(
      `SELECT draft_version AS "draftVersion",
              ARRAY(SELECT row_to_json(item) FROM (
                SELECT ${ITEM_COLUMNS} FROM setlist_draft_items
                WHERE event_id = $1 AND $2::boolean ORDER BY position
              ) AS item) AS items
       FROM setlists WHERE event_id = $1`,
      [eventId, canEdit],
    );
    const { draftVersion, items } = rows[0] ?? { draftVersion: 1, items: [] };
    return { draftVersion, draft: { items } };
  }

  async draftItems(eventId: string): Promise<SetlistItem[]> {
    const { rows } = await this.db.query<SetlistItem>(
      `SELECT ${ITEM_COLUMNS} FROM setlist_draft_items WHERE event_id = $1 ORDER BY position`,
      [eventId],
    );
    return rows;
  }

  async replaceDraft(eventId: string, items: readonly SetlistItem[]): Promise<void> {
    await this.db.query('DELETE FROM setlist_draft_items WHERE event_id = $1', [eventId]);
    await insertItems(this.db, 'setlist_draft_items', 'event_id', eventId, items);
    await this.db.query(
      'UPDATE setlists SET draft_version = draft_version + 1 WHERE event_id = $1',
      [eventId],
    );
  }

  async latestRevision(eventId: string): Promise<SetlistRevision | null> {
    const { rows } = await this.db.query<
      Omit<SetlistRevision, 'items' | 'publishedAt'> & {
        publishedAt: Date;
      }
    >(
      `SELECT id, number, published_at AS "publishedAt", published_by AS "publishedBy"
       FROM setlist_revisions WHERE event_id = $1 ORDER BY number DESC LIMIT 1`,
      [eventId],
    );
    const [revision] = rows;
    if (!revision) return null;
    const items = await this.db.query<SetlistItem>(
      `SELECT ${ITEM_COLUMNS} FROM setlist_revision_items WHERE revision_id = $1 ORDER BY position`,
      [revision.id],
    );
    return { ...revision, publishedAt: revision.publishedAt.toISOString(), items: items.rows };
  }

  async wasPublished(eventId: string, idempotencyKey: string): Promise<boolean> {
    const { rows } = await this.db.query(
      'SELECT 1 FROM setlist_revisions WHERE event_id = $1 AND idempotency_key = $2',
      [eventId, idempotencyKey],
    );
    return rows.length > 0;
  }

  async insertRevision(
    eventId: string,
    revision: SetlistRevision,
    idempotencyKey: string,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO setlist_revisions
         (id, event_id, number, published_by, published_at, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        revision.id,
        eventId,
        revision.number,
        revision.publishedBy,
        revision.publishedAt,
        idempotencyKey,
      ],
    );
    await insertItems(
      this.db,
      'setlist_revision_items',
      'revision_id',
      revision.id,
      revision.items,
    );
  }
}
