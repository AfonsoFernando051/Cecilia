import type { SetlistState } from '@missa/api-client';
import { checkDraftItems, checkMomentNames, publishRevision } from '@missa/domain';
import type { Capability, MinistryEvent, SetlistItem } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type {
  CatalogVersions,
  EventLookup,
  MinistryAuthorization,
  SetlistRepository,
} from './ports';

/** Validador forte do rascunho para `If-Match`. */
export const etagOf = (version: number) => `"${version}"`;

export interface SetlistsDependencies {
  readonly setlists: SetlistRepository;
  readonly events: EventLookup;
  readonly access: MinistryAuthorization;
  readonly catalog: CatalogVersions;
  readonly transactions: Transactions;
  readonly clock: Clock;
  readonly ids: Ids;
}

export class Setlists {
  constructor(private readonly deps: SetlistsDependencies) {}

  async state(userId: string, eventId: string): Promise<SetlistState> {
    const { setlists, events, access, transactions } = this.deps;
    return transactions.run(async () => {
      const event = await events.get(userId, eventId, 'read');
      const capabilities = await access.capabilitiesOf(userId, event.ministryId);
      const canEdit = capabilities.includes('manage_setlists');
      return {
        eventId,
        // Rascunho é invisível para quem não edita (US03).
        ...(await setlists.readDraft(eventId, canEdit)),
        published: await setlists.latestRevision(eventId),
        canEdit,
        canPublish: capabilities.includes('publish_setlists'),
      };
    });
  }

  /** Última revisão publicada, para quem participa do ministério do evento. */
  published(userId: string, eventId: string) {
    const { transactions, events, setlists } = this.deps;
    return transactions.run(async () => {
      const event = await events.get(userId, eventId, 'read');
      return { event, revision: await setlists.latestRevision(eventId) };
    });
  }

  async saveDraft(
    userId: string,
    eventId: string,
    ifMatch: string | undefined,
    items: readonly SetlistItem[],
  ): Promise<SetlistState> {
    const { setlists, transactions } = this.deps;
    await transactions.run(async () => {
      const { type } = await this.permitted(userId, eventId, 'manage_setlists');
      const misplaced = checkMomentNames(type, items);
      if (misplaced) throw new ApplicationError('invalid', misplaced);
      if (ifMatch === undefined) {
        throw new ApplicationError('precondition-required', 'precondition-required');
      }
      const version = await setlists.lock(eventId);
      if (ifMatch !== etagOf(version)) {
        throw new ApplicationError('precondition-failed', 'stale-draft');
      }
      await this.requireUsable(items, await setlists.draftItems(eventId));
      await setlists.replaceDraft(eventId, items);
    });
    return this.state(userId, eventId);
  }

  /** A mesma chave de idempotência nunca cria uma segunda revisão. */
  async publish(userId: string, eventId: string, idempotencyKey: string): Promise<SetlistState> {
    const { setlists, transactions, clock, ids } = this.deps;
    await transactions.run(async () => {
      await this.permitted(userId, eventId, 'publish_setlists');
      await setlists.lock(eventId);
      if (await setlists.wasPublished(eventId, idempotencyKey)) return;
      const result = publishRevision({
        draft: { items: await setlists.draftItems(eventId) },
        previous: await setlists.latestRevision(eventId),
        id: ids.next(),
        publishedAt: clock.now().toISOString(),
        publishedBy: userId,
      });
      if (!result.ok) throw new ApplicationError('invalid', result.error);
      await setlists.insertRevision(eventId, result.value, idempotencyKey);
    });
    return this.state(userId, eventId);
  }

  private async permitted(
    userId: string,
    eventId: string,
    capability: Capability,
  ): Promise<MinistryEvent> {
    const event = await this.deps.events.get(userId, eventId, 'write');
    await this.deps.access.requireCapability(userId, event.ministryId, capability);
    return event;
  }

  /**
   * Cada item aponta uma versão da música indicada. Só entra conteúdo publicado, e um tom
   * diferente do original exige a transposição concedida (ADR-014). Um item já presente
   * continua, mesmo que a música tenha sido retirada ou a concessão tenha acabado.
   */
  private async requireUsable(
    items: readonly SetlistItem[],
    current: readonly SetlistItem[],
  ): Promise<void> {
    const found = await this.deps.catalog.versions(items.map((item) => item.songVersionId));
    const error = checkDraftItems(items, current, found);
    if (error) throw new ApplicationError('invalid', error);
  }
}
