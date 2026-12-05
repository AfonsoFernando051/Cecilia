import type { IssuedInvitation } from '@missa/api-client';
import { acceptInvitation, revokeInvitation } from '@missa/domain';
import type { Invitation, Ministry } from '@missa/domain';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { requireCapability } from './access';
import {
  findInvitations,
  INVITATION_COLUMNS,
  toInvitation,
  type InvitationRow,
} from './invitation-store';
import { loadMembership, lockMinistry } from './membership-store';

const VALIDITY_DAYS = 7;
const CODE_BYTES = 24;

/** O código tem alta entropia, então um hash rápido basta para não guardá-lo (BR13). */
const hashOf = (code: string) => createHash('sha256').update(code).digest('hex');

async function requireInvitation(
  tx: Queryable,
  filter: Parameters<typeof findInvitations>[1],
): Promise<Invitation> {
  const [invitation] = await findInvitations(tx, filter);
  if (!invitation) throw new NotFoundException();
  return invitation;
}

@Injectable()
export class Invitations {
  constructor(@Inject(Database) private readonly database: Database) {}

  issue(userId: string, ministryId: string, roleId: string): Promise<IssuedInvitation> {
    const code = randomBytes(CODE_BYTES).toString('base64url');
    return this.database.transaction(async (tx) => {
      await lockMinistry(tx, ministryId);
      const state = await loadMembership(tx, ministryId);
      requireCapability(state, userId, 'manage_members');
      if (!state.roles.some((role) => role.id === roleId)) throw new NotFoundException();
      const { rows } = await tx.query<InvitationRow>(
        `INSERT INTO invitations (ministry_id, role_id, token_hash, created_by, expires_at)
         VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))
         RETURNING ${INVITATION_COLUMNS}`,
        [ministryId, roleId, hashOf(code), userId, VALIDITY_DAYS],
      );
      if (!rows[0]) throw new Error('Created invitation could not be loaded');
      return { ...toInvitation(rows[0]), code };
    });
  }

  revoke(userId: string, ministryId: string, invitationId: string): Promise<Invitation> {
    return this.database.transaction(async (tx) => {
      await lockMinistry(tx, ministryId);
      requireCapability(await loadMembership(tx, ministryId), userId, 'manage_members');
      const invitation = await requireInvitation(tx, { ministryId, invitationId });
      const result = revokeInvitation(invitation);
      if (!result.ok) throw new ConflictException(result.error);
      await tx.query("UPDATE invitations SET status = 'revoked' WHERE id = $1", [invitationId]);
      return result.value;
    });
  }

  accept(userId: string, code: string): Promise<Ministry> {
    const filter = { tokenHash: hashOf(code) };
    return this.database.transaction(async (tx) => {
      const { ministryId } = await requireInvitation(tx, filter);
      const ministry = await lockMinistry(tx, ministryId);
      // Lido de novo depois da trava: outra pessoa pode ter usado o código enquanto isso.
      const invitation = await requireInvitation(tx, filter);
      const { rows } = await tx.query<{ now: Date }>('SELECT now() AS now', []);
      const result = acceptInvitation(invitation, rows[0]?.now ?? new Date());
      if (!result.ok) throw new ConflictException(result.error);

      await tx.query(
        `UPDATE invitations SET status = 'accepted', accepted_by = $2, accepted_at = now()
         WHERE id = $1`,
        [invitation.id, userId],
      );
      // Quem já participa mantém o papel; quem saiu volta com o papel do convite.
      await tx.query(
        `INSERT INTO ministry_members (ministry_id, user_id, role_id) VALUES ($1, $2, $3)
         ON CONFLICT (ministry_id, user_id)
         DO UPDATE SET role_id = EXCLUDED.role_id, status = 'active'
         WHERE ministry_members.status = 'revoked'`,
        [ministryId, userId, invitation.roleId],
      );
      return ministry;
    });
  }
}
