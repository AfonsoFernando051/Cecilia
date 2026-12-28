import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

const instant = (at: Date) => at.toISOString();

/** Quando os repertórios foram publicados, para o relatório de uso (BR57). */
@Injectable()
export class PostgresSetlistActivity {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async publications(): Promise<Array<{ eventId: string; accountId: string; at: string }>> {
    const { rows } = await this.db.query<{ eventId: string; accountId: string; at: Date }>(
      `SELECT event_id AS "eventId", published_by AS "accountId", published_at AS at
       FROM setlist_revisions`,
      [],
    );
    return rows.map(({ eventId, accountId, at }) => ({ eventId, accountId, at: instant(at) }));
  }
}
