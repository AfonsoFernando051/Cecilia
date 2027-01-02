import { convertRehearsalSetlist, type MomentsType } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { SetlistRepository } from './ports';

/**
 * O repertório do ensaio que se transforma no evento que ele prepara (BR77). Roda na transação do
 * módulo de eventos, que confere quem pode e trava o evento antes (ADR-059).
 */
export class RehearsalSetlists {
  constructor(private readonly setlists: SetlistRepository) {}

  async convert(setlistId: string): Promise<MomentsType> {
    await this.setlists.lock(setlistId);
    const converted = convertRehearsalSetlist(
      await this.setlists.draft(setlistId),
      await this.setlists.latestRevision(setlistId),
    );
    if (!converted.ok) throw new ApplicationError('conflict', converted.error);
    await this.setlists.replaceDraft(setlistId, converted.value.draft);
    await this.setlists.dropPublishedMomentsType(setlistId);
    return converted.value.type;
  }
}
