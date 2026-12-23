import type { PlatformRole, User } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { PlatformRoleRecord, PlatformRoleRepository } from '../application/ports';

const COLUMNS = `id, display_name AS "displayName", email,
  is_moderator AS "isModerator", is_admin AS "isAdmin"`;

/** Nem excluída, nem aguardando exclusão (ADR-022). */
const MANAGEABLE = `auth_issuer <> 'deleted' AND NOT EXISTS (
  SELECT 1 FROM account_deletions deletion
  WHERE deletion.user_id = users.id AND deletion.purged_at IS NULL)`;

/** O que `normalizeSearchText` faz com o texto procurado, feito no banco com as colunas. */
const SEARCHABLE = `regexp_replace(
  normalize(lower(display_name || ' ' || email), NFD), '[\\u0300-\\u036f]', '', 'g')`;

/** O nome da coluna vem daqui, nunca do pedido. */
const ROLE_COLUMN: Readonly<Record<PlatformRole, string>> = {
  admin: 'is_admin',
  moderator: 'is_moderator',
};

@Injectable()
export class PostgresPlatformRoles implements PlatformRoleRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async lockAdminIds(): Promise<string[]> {
    // `NO KEY`: não impede quem só referencia a conta. A ordem fixa evita impasse.
    await this.db.query('SELECT 1 FROM users WHERE is_admin ORDER BY id FOR NO KEY UPDATE', []);
    // Em outra consulta: quem esperou a trava precisa ver o que a transação anterior gravou,
    // inclusive um pedido de exclusão, que não altera a linha travada.
    const { rows } = await this.db.query<{ id: string }>(
      `SELECT id FROM users WHERE is_admin AND ${MANAGEABLE}`,
      [],
    );
    return rows.map((row) => row.id);
  }

  async findManageable(userId: string): Promise<User | null> {
    const { rows } = await this.db.query<User>(
      `SELECT ${COLUMNS} FROM users WHERE id = $1 AND ${MANAGEABLE} FOR NO KEY UPDATE`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async setRole(userId: string, role: PlatformRole, granted: boolean): Promise<User> {
    const { rows } = await this.db.query<User>(
      `UPDATE users SET ${ROLE_COLUMN[role]} = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [userId, granted],
    );
    if (!rows[0]) throw new Error('Changed account could not be loaded');
    return rows[0];
  }

  async record({ actorId, targetId, role, granted }: PlatformRoleRecord): Promise<void> {
    await this.db.query(
      `INSERT INTO platform_role_changes (actor_id, target_id, role, granted)
       VALUES ($1, $2, $3, $4)`,
      [actorId, targetId, role, granted],
    );
  }

  async search(sought: string, limit: number, offset: number) {
    // `strpos` não tem curingas: `%` e `_` digitados são texto comum.
    const matches = `${MANAGEABLE} AND strpos(${SEARCHABLE}, $1) > 0`;
    const { rows } = await this.db.query<User>(
      `SELECT ${COLUMNS} FROM users WHERE ${matches}
       ORDER BY (is_admin OR is_moderator) DESC, lower(display_name), id
       LIMIT $2 OFFSET $3`,
      [sought, limit, offset],
    );
    const counted = await this.db.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM users WHERE ${matches}`,
      [sought],
    );
    return { items: rows, total: counted.rows[0]?.total ?? 0 };
  }
}
