import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { AccountNameRepository } from '../application/ports';

@Injectable()
export class PostgresAccountNames implements AccountNameRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async displayNames(userIds: readonly string[]): Promise<Map<string, string>> {
    const { rows } = await this.db.query<{ id: string; displayName: string }>(
      'SELECT id, display_name AS "displayName" FROM users WHERE id = ANY ($1::uuid[])',
      [[...new Set(userIds)]],
    );
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }
}
