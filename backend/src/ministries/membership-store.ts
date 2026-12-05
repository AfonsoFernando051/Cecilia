import { CAPABILITIES } from '@missa/domain';
import type { Member, MembershipChange, MembershipState, Ministry, Role } from '@missa/domain';
import { NotFoundException } from '@nestjs/common';
import type { Queryable } from '../database/database';

const MINISTRY_BY_ID = 'SELECT id, name, community FROM ministries WHERE id = $1';

export async function requireMinistry(db: Queryable, ministryId: string): Promise<Ministry> {
  const { rows } = await db.query<Ministry>(MINISTRY_BY_ID, [ministryId]);
  if (!rows[0]) throw new NotFoundException();
  return rows[0];
}

/**
 * Trava o ministério até o fim da transação. Mudanças simultâneas de membros e convites
 * entram em fila, e quem chega depois enxerga o que já foi gravado (BR02, BR13).
 */
export async function lockMinistry(tx: Queryable, ministryId: string): Promise<Ministry> {
  const { rows } = await tx.query<Ministry>(`${MINISTRY_BY_ID} FOR UPDATE`, [ministryId]);
  if (!rows[0]) throw new NotFoundException();
  return rows[0];
}

export async function loadMembership(db: Queryable, ministryId: string): Promise<MembershipState> {
  const members = await db.query<Member>(
    `SELECT member.id, member.user_id AS "userId", account.display_name AS "displayName",
            member.role_id AS "roleId", member.status
     FROM ministry_members member JOIN users account ON account.id = member.user_id
     WHERE member.ministry_id = $1
     ORDER BY account.display_name, member.id`,
    [ministryId],
  );
  const roles = await db.query<Role>(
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

/** Grava uma mudança já aprovada pelas regras do domínio. */
export async function saveMembershipChange(
  tx: Queryable,
  ministryId: string,
  change: MembershipChange,
): Promise<void> {
  switch (change.kind) {
    case 'assign-role':
      await tx.query(
        'UPDATE ministry_members SET role_id = $3 WHERE ministry_id = $1 AND id = $2',
        [ministryId, change.memberId, change.roleId],
      );
      return;
    case 'revoke-member':
      await tx.query(
        "UPDATE ministry_members SET status = 'revoked' WHERE ministry_id = $1 AND id = $2",
        [ministryId, change.memberId],
      );
      return;
    case 'set-role-capabilities':
      await tx.query('DELETE FROM role_permissions WHERE role_id = $1', [change.roleId]);
      await tx.query(
        'INSERT INTO role_permissions (role_id, capability) SELECT $1, unnest($2::text[])',
        [change.roleId, [...new Set(change.capabilities)]],
      );
      return;
  }
}
