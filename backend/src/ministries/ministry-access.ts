import type { Capability, MembershipState } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../database/database';
import { requireActiveMember, requireCapability } from './access';
import { loadMembership, requireMinistry } from './membership-store';

/**
 * Autorização por ministério para os outros módulos. Ministério inexistente responde 404;
 * conta sem associação ativa ou sem a capacidade, 403 (RNF01, BR03).
 */
@Injectable()
export class MinistryAccess {
  constructor(@Inject(Database) private readonly database: Database) {}

  async requireMember(userId: string, ministryId: string): Promise<void> {
    requireActiveMember(await this.membershipOf(ministryId), userId);
  }

  async requireCapability(
    userId: string,
    ministryId: string,
    capability: Capability,
  ): Promise<void> {
    requireCapability(await this.membershipOf(ministryId), userId, capability);
  }

  private async membershipOf(ministryId: string): Promise<MembershipState> {
    await requireMinistry(this.database, ministryId);
    return loadMembership(this.database, ministryId);
  }
}
