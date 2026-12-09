import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import type { Ministry } from '@missa/domain';
import type { MinistryRepository } from './ports';

/** Todo ministério começa com estes dois papéis; quem cria fica no primeiro, com tudo. */
export interface StartingRoleNames {
  readonly coordinator: string;
  readonly musician: string;
}

export class Ministries {
  constructor(
    private readonly ministries: MinistryRepository,
    private readonly roleNames: StartingRoleNames,
    private readonly personalSpaceName: string,
  ) {}

  openPersonalSpace(userId: string): Promise<Ministry> {
    return this.ministries.findOrCreatePersonalSpace({
      name: this.personalSpaceName,
      createdBy: userId,
      coordinatorRole: this.roleNames.coordinator,
      coordinatorCapabilities: CAPABILITIES,
    });
  }

  create(userId: string, name: string): Promise<Ministry> {
    return this.ministries.create({
      name,
      createdBy: userId,
      coordinatorRole: this.roleNames.coordinator,
      coordinatorCapabilities: CAPABILITIES,
      musicianRole: this.roleNames.musician,
    });
  }

  /**
   * Toda conta tem o espaço pessoal sem precisar pedir (BR20): ele nasce na primeira listagem,
   * o que cobre qualquer forma de cadastro e as contas anteriores.
   */
  async listFor(userId: string): Promise<MinistrySummary[]> {
    const mine = await this.ministries.summariesOf(userId);
    if (mine.some(({ ministry }) => ministry.kind === 'personal')) return mine;
    await this.openPersonalSpace(userId);
    return this.ministries.summariesOf(userId);
  }
}
