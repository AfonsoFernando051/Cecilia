import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

const instant = (at: Date) => at.toISOString();

/** Quando os eventos foram criados e de que ministério são, para o relatório de uso (BR57). */
@Injectable()
export class PostgresEventActivity {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  /**
   * As ocorrências de uma repetição nascem sozinhas, até meses depois: conta a regra. As datas do
   * mesmo evento contam pela primeira.
   */
  async creations(): Promise<Array<{ accountId: string; at: string }>> {
    const { rows } = await this.db.query<{ accountId: string; at: Date }>(
      `SELECT created_by AS "accountId", created_at AS at FROM event_recurrences
       UNION ALL
       SELECT created_by, min(created_at) FROM events
       WHERE recurrence_id IS NULL
       GROUP BY coalesce(series_id, id), created_by`,
      [],
    );
    return rows.map(({ accountId, at }) => ({ accountId, at: instant(at) }));
  }

  async ministriesOf(eventIds: readonly string[]): Promise<Map<string, string>> {
    const { rows } = await this.db.query<{ id: string; ministryId: string }>(
      'SELECT id, ministry_id AS "ministryId" FROM events WHERE id = ANY ($1::uuid[])',
      [[...new Set(eventIds)]],
    );
    return new Map(rows.map(({ id, ministryId }) => [id, ministryId]));
  }
}
