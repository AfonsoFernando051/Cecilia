import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { NewShare, SetlistShareRepository, StoredShare } from '../application/ports';

const SHARE_COLUMNS = `event_id AS "eventId", ministry_id AS "ministryId",
  created_at AS "createdAt"`;

type ShareRow = Omit<StoredShare, 'createdAt'> & { readonly createdAt: Date };

const toShare = (row: ShareRow): StoredShare => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
});

/** Links de repertório (ADR-040): o código nunca entra no banco, só o hash dele. */
@Injectable()
export class PostgresSetlistShares implements SetlistShareRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async ofEvent(eventId: string): Promise<StoredShare[]> {
    const { rows } = await this.db.query<ShareRow>(
      `SELECT ${SHARE_COLUMNS} FROM setlist_shares WHERE event_id = $1 ORDER BY created_at, id`,
      [eventId],
    );
    return rows.map(toShare);
  }

  async insert(share: NewShare): Promise<void> {
    await this.db.query(
      `INSERT INTO setlist_shares (id, event_id, ministry_id, code_hash, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [share.id, share.eventId, share.ministryId, share.codeHash, share.createdBy, share.createdAt],
    );
  }

  async removeAll(eventId: string): Promise<void> {
    await this.db.query('DELETE FROM setlist_shares WHERE event_id = $1', [eventId]);
  }

  async byCodeHash(codeHash: string): Promise<StoredShare | null> {
    const { rows } = await this.db.query<ShareRow>(
      `SELECT ${SHARE_COLUMNS} FROM setlist_shares WHERE code_hash = $1`,
      [codeHash],
    );
    return rows[0] ? toShare(rows[0]) : null;
  }
}
