import type { MinistryDetail } from '@missa/api-client';
import { applyMembershipChange, CAPABILITIES, memberCan } from '@missa/domain';
import type { MembershipChange, MembershipState, Ministry } from '@missa/domain';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { activeMember, requireActiveMember, requireCapability } from './access';
import { findInvitations } from './invitation-store';
import {
  loadMembership,
  lockMinistry,
  requireMinistry,
  saveMembershipChange,
} from './membership-store';

/**
 * O que a pessoa vê do ministério. Não exige associação: quem acabou de sair ainda recebe
 * o resultado da própria ação, sem convites nem capacidades.
 */
async function viewOf(
  db: Queryable,
  ministry: Ministry,
  state: MembershipState,
  userId: string,
): Promise<MinistryDetail> {
  const me = activeMember(state, userId);
  const canManage = memberCan(me, state.roles, 'manage_members');
  return {
    ministry,
    members: state.members,
    roles: state.roles,
    // Convites só são visíveis para quem gerencia membros.
    invitations: canManage ? await findInvitations(db, { ministryId: ministry.id }) : [],
    myCapabilities: CAPABILITIES.filter((capability) => memberCan(me, state.roles, capability)),
  };
}

@Injectable()
export class Memberships {
  constructor(@Inject(Database) private readonly database: Database) {}

  async detail(userId: string, ministryId: string): Promise<MinistryDetail> {
    const ministry = await requireMinistry(this.database, ministryId);
    const state = await loadMembership(this.database, ministryId);
    requireActiveMember(state, userId);
    return viewOf(this.database, ministry, state, userId);
  }

  change(userId: string, ministryId: string, change: MembershipChange): Promise<MinistryDetail> {
    return this.database.transaction(async (tx) => {
      const ministry = await lockMinistry(tx, ministryId);
      const state = await loadMembership(tx, ministryId);
      requireCapability(state, userId, 'manage_members');
      // Regra do domínio: alvo precisa ser deste ministério e sobrar um administrador.
      const result = applyMembershipChange(state, change);
      if (!result.ok) {
        throw result.error === 'last-admin'
          ? new ConflictException(result.error)
          : new NotFoundException();
      }
      await saveMembershipChange(tx, ministryId, change);
      return viewOf(tx, ministry, await loadMembership(tx, ministryId), userId);
    });
  }
}
