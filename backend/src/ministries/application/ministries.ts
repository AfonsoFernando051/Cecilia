import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import type { Ministry } from '@missa/domain';
import type { MinistryRepository } from './ports';

/** Todo ministério começa com estes papéis; quem cria fica na coordenação, com tudo. */
const COORDINATOR_ROLE = 'Coordenação';
const MUSICIAN_ROLE = 'Músicos';

export class Ministries {
  constructor(private readonly ministries: MinistryRepository) {}

  create(userId: string, name: string): Promise<Ministry> {
    return this.ministries.create({
      name,
      createdBy: userId,
      coordinatorRole: COORDINATOR_ROLE,
      coordinatorCapabilities: CAPABILITIES,
      musicianRole: MUSICIAN_ROLE,
    });
  }

  listFor(userId: string): Promise<MinistrySummary[]> {
    return this.ministries.summariesOf(userId);
  }
}
