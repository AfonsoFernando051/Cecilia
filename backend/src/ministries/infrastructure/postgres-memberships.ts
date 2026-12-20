import { CAPABILITIES } from '@missa/domain';
import type { Member, MembershipChange, MembershipState, Ministry, Role } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { MembershipRepository } from '../application/ports';

const MINISTRY_BY_ID = 'SELECT id, name, kind FROM ministries WHERE id = $1';

@Injectable()
export class PostgresMemberships implements MembershipRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async find(ministryId: string): Promise<Ministry | null> {
    const { rows } = await this.db.query<Ministry>(MINISTRY_BY_ID, [ministryId]);
    return rows[0] ?? null;
  }

  async lock(ministryId: string): Promise<Ministry | null> {
    const { rows } = await this.db.query<Ministry>(`${MINISTRY_BY_ID} FOR UPDATE`, [ministryId]);
    return rows[0] ?? null;
  }

  async load(ministryId: string, userId?: string): Promise<MembershipState> {
    const members = await this.db.query<Member>(
      `SELECT member.id, member.user_id AS "userId", account.display_name AS "displayName",
              member.role_id AS "roleId", member.status
       FROM ministry_members member JOIN users account ON account.id = member.user_id
       WHERE member.ministry_id = $1 ${userId === undefined ? '' : 'AND member.user_id = $2'}
       ORDER BY account.display_name, member.id`,
      userId === undefined ? [ministryId] : [ministryId, userId],
    );
    const roles = await this.db.query<Role>(
      `SELECT role.id, role.name,
              ARRAY(SELECT capability FROM role_permissions WHERE role_id = role.id
                    ORDER BY array_position($2::text[], capability)) AS capabilities
       FROM ministry_roles role
       WHERE role.ministry_id = $1
       ORDER BY role.name, role.id`,
      [ministryId, [...CAPABILITIES]],
    );
    return { members: members.rows, roles: roles.rows };
  }

  async save(ministryId: string, change: MembershipChange): Promise<void> {
    switch (change.kind) {
      case 'assign-role':
        await this.db.query(
          'UPDATE ministry_members SET role_id = $3 WHERE ministry_id = $1 AND id = $2',
          [ministryId, change.memberId, change.roleId],
        );
        return;
      case 'revoke-member':
        await this.db.query(
          // Remover vale também para quem ainda podia voltar (ADR-022).
          `UPDATE ministry_members
           SET status = 'revoked', awaiting_return = false, left_at = clock_timestamp()
           WHERE ministry_id = $1 AND id = $2`,
          [ministryId, change.memberId],
        );
        return;
      case 'set-role-capabilities':
        await this.db.query('DELETE FROM role_permissions WHERE role_id = $1', [change.roleId]);
        await this.db.query(
          'INSERT INTO role_permissions (role_id, capability) SELECT $1, unnest($2::text[])',
          [change.roleId, [...new Set(change.capabilities)]],
        );
        return;
    }
  }

  async leftAt(ministryId: string, userId: string): Promise<string | null> {
    const { rows } = await this.db.query<{ leftAt: Date | null }>(
      `SELECT left_at AS "leftAt" FROM ministry_members WHERE ministry_id = $1 AND user_id = $2`,
      [ministryId, userId],
    );
    return rows[0]?.leftAt?.toISOString() ?? null;
  }

  async admit(ministryId: string, userId: string, roleId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO ministry_members (ministry_id, user_id, role_id) VALUES ($1, $2, $3)
       ON CONFLICT (ministry_id, user_id)
       DO UPDATE SET role_id = EXCLUDED.role_id, status = 'active', awaiting_return = false,
                     left_at = NULL
       WHERE ministry_members.status = 'revoked'`,
      [ministryId, userId, roleId],
    );
  }
}
