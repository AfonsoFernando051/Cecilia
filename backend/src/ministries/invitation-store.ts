import type { Invitation } from '@missa/domain';
import type { Queryable } from '../database/database';

/** Sem `token_hash`: o hash nunca sai do banco. */
export const INVITATION_COLUMNS = `id, ministry_id AS "ministryId", role_id AS "roleId",
  status, expires_at AS "expiresAt"`;

export interface InvitationRow extends Omit<Invitation, 'expiresAt'> {
  readonly expiresAt: Date;
}

export function toInvitation({ expiresAt, ...invitation }: InvitationRow): Invitation {
  return { ...invitation, expiresAt: expiresAt.toISOString() };
}

type InvitationFilter =
  | { readonly ministryId: string }
  | { readonly ministryId: string; readonly invitationId: string }
  | { readonly tokenHash: string };

function condition(filter: InvitationFilter): { where: string; values: string[] } {
  if ('tokenHash' in filter) return { where: 'token_hash = $1', values: [filter.tokenHash] };
  if ('invitationId' in filter) {
    return {
      where: 'ministry_id = $1 AND id = $2',
      values: [filter.ministryId, filter.invitationId],
    };
  }
  return { where: 'ministry_id = $1', values: [filter.ministryId] };
}

export async function findInvitations(
  db: Queryable,
  filter: InvitationFilter,
): Promise<Invitation[]> {
  const { where, values } = condition(filter);
  const { rows } = await db.query<InvitationRow>(
    `SELECT ${INVITATION_COLUMNS} FROM invitations WHERE ${where} ORDER BY created_at, id`,
    values,
  );
  return rows.map(toInvitation);
}
