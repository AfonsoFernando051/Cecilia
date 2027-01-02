import type { MomentsType, SetlistDraft, SetlistItem, SetlistRevision } from '@missa/domain';
import { tidyMoments } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { SetlistRepository, StoredDraft } from '../application/ports';

const ITEM_COLUMNS = `item_key AS "itemKey", song_id AS "songId",
  song_version_id AS "songVersionId", moment, moment_name AS "momentName",
  event_key AS "eventKey", capo, notes`;

const DRAFT_QUERY = `SELECT draft_version AS "draftVersion",
  CASE WHEN $2::boolean THEN draft_moments ELSE '{}' END AS moments,
  CASE WHEN $2::boolean THEN moments_type END AS "momentsType",
  ARRAY(SELECT row_to_json(item) FROM (
    SELECT ${ITEM_COLUMNS} FROM setlist_draft_items
    WHERE event_id = $1 AND $2::boolean ORDER BY position
  ) AS item) AS items
  FROM setlists WHERE event_id = $1`;

const LATEST_QUERY = `SELECT id, number, published_at AS "publishedAt", published_by AS "publishedBy",
  moments_type AS "momentsType",
  (SELECT json_agg(item) FROM (
    SELECT ${ITEM_COLUMNS} FROM setlist_revision_items
    WHERE revision_id = r.id ORDER BY position
  ) item) AS items
  FROM setlist_revisions r WHERE event_id = $1 ORDER BY number DESC LIMIT 1`;

type DraftRow = {
  draftVersion: number;
  items: SetlistItem[];
  moments: string[];
  momentsType: MomentsType | null;
};
type RevisionRow = Omit<SetlistRevision, 'items' | 'publishedAt' | 'momentsType'> & {
  momentsType: MomentsType | null;
  publishedAt: Date | string;
  items: SetlistItem[] | null;
};

// Mantém o formato original dos itens sem capotraste e sem anotações.
function readItems(rows: SetlistItem[] | null | undefined): SetlistItem[] {
  return (rows ?? []).map(({ capo, notes, ...item }) => ({
    ...item,
    ...(capo ? { capo } : {}),
    ...(notes?.length ? { notes } : {}),
  }));
}

function toDraft(row?: DraftRow): StoredDraft {
  // O momento com música é lido dos itens, também nos rascunhos anteriores à coluna.
  const draft = tidyMoments({
    items: readItems(row?.items),
    moments: row?.moments ?? [],
    momentsType: row?.momentsType,
  });
  return { draftVersion: row?.draftVersion ?? 1, draft };
}

function toRevision(row?: RevisionRow | null): SetlistRevision | null {
  if (!row) return null;
  const { momentsType, ...revision } = row;
  return {
    ...revision,
    ...(momentsType ? { momentsType } : {}),
    publishedAt: new Date(row.publishedAt).toISOString(),
    items: readItems(row.items),
  };
}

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
          moment_name, capo, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        ownerId,
        position,
        item.itemKey,
        item.songId,
        item.songVersionId,
        item.moment,
        item.eventKey,
        item.momentName,
        item.capo ?? 0,
        JSON.stringify(item.notes ?? []),
      ],
    );
  }
}

/** `event_id` guarda o id da primeira data do evento, que responde por todas (ADR-040). */
@Injectable()
export class PostgresSetlists implements SetlistRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async lock(setlistId: string): Promise<number> {
    await this.db.query(
      'INSERT INTO setlists (event_id) VALUES ($1) ON CONFLICT (event_id) DO NOTHING',
      [setlistId],
    );
    const { rows } = await this.db.query<{ draftVersion: number }>(
      'SELECT draft_version AS "draftVersion" FROM setlists WHERE event_id = $1 FOR UPDATE',
      [setlistId],
    );
    if (!rows[0]) throw new Error('Setlist could not be locked');
    return rows[0].draftVersion;
  }

  async readDraft(setlistId: string, canEdit: boolean): Promise<StoredDraft> {
    const { rows } = await this.db.query<DraftRow>(DRAFT_QUERY, [setlistId, canEdit]);
    return toDraft(rows[0]);
  }

  async readState(setlistId: string, canEdit: boolean) {
    const { rows } = await this.db.query<DraftRow & { published: RevisionRow | null }>(
      `SELECT draft.*, (SELECT row_to_json(revision) FROM (${LATEST_QUERY}) revision) AS published
       FROM (${DRAFT_QUERY}) draft`,
      [setlistId, canEdit],
    );
    return { ...toDraft(rows[0]), published: toRevision(rows[0]?.published) };
  }

  async draft(setlistId: string): Promise<SetlistDraft> {
    return (await this.readDraft(setlistId, true)).draft;
  }

  async replaceDraft(setlistId: string, draft: SetlistDraft): Promise<void> {
    await this.db.query('DELETE FROM setlist_draft_items WHERE event_id = $1', [setlistId]);
    await insertItems(this.db, 'setlist_draft_items', 'event_id', setlistId, draft.items);
    await this.db.query(
      `UPDATE setlists SET draft_version = draft_version + 1, draft_moments = $2,
         moments_type = $3
       WHERE event_id = $1`,
      [setlistId, draft.moments ?? [], draft.momentsType ?? null],
    );
  }

  async latestRevision(setlistId: string): Promise<SetlistRevision | null> {
    const { rows } = await this.db.query<RevisionRow>(LATEST_QUERY, [setlistId]);
    return toRevision(rows[0]);
  }

  async wasPublished(setlistId: string, idempotencyKey: string): Promise<boolean> {
    const { rows } = await this.db.query(
      'SELECT 1 FROM setlist_revisions WHERE event_id = $1 AND idempotency_key = $2',
      [setlistId, idempotencyKey],
    );
    return rows.length > 0;
  }

  async dropPublishedMomentsType(setlistId: string): Promise<void> {
    await this.db.query('UPDATE setlist_revisions SET moments_type = NULL WHERE event_id = $1', [
      setlistId,
    ]);
  }

  async insertRevision(
    setlistId: string,
    revision: SetlistRevision,
    idempotencyKey: string,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO setlist_revisions
         (id, event_id, number, published_by, published_at, idempotency_key, moments_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        revision.id,
        setlistId,
        revision.number,
        revision.publishedBy,
        revision.publishedAt,
        idempotencyKey,
        revision.momentsType ?? null,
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
