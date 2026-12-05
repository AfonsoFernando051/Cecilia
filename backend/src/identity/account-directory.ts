import { Injectable } from '@nestjs/common';
import type { Queryable } from '../database/database';

/** Nomes de exibição para outros módulos, sem expor e-mail ou identificadores externos. */
@Injectable()
export class AccountDirectory {
  async displayNames(db: Queryable, userIds: readonly string[]): Promise<Map<string, string>> {
    const { rows } = await db.query<{ id: string; displayName: string }>(
      'SELECT id, display_name AS "displayName" FROM users WHERE id = ANY ($1::uuid[])',
      [[...new Set(userIds)]],
    );
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }
}
