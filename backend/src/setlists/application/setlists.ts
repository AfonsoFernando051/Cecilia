import type { SetlistState } from '@missa/api-client';
import {
  checkDraftItems,
  checkMomentNames,
  keepEmptyMoments,
  keepUnsentNotes,
  publishRevision,
  seriesIdOf,
  tidyMoments,
} from '@missa/domain';
import type { Capability, MinistryEvent, SetlistDraft, SetlistItem } from '@missa/domain';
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

/**
 * O repertório de um evento, que é o mesmo em todas as datas dele (BR39): quem abre, grava ou
 * publica por uma data mexe no de todas. A data pedida só decide quem pode e o que aparece.
 */
export class Setlists {
  constructor(private readonly deps: SetlistsDependencies) {}

  async state(userId: string, eventId: string): Promise<SetlistState> {
    const { setlists, events, access, transactions } = this.deps;
    return transactions.run(async () => {
      const { event, guest } = await events.open(userId, eventId, 'read');
      const setlistId = seriesIdOf(event);
      // O convidado só lê o publicado: não tem papel no ministério (BR62).
      const capabilities = guest ? [] : await access.capabilitiesOf(userId, event.ministryId);
      const canEdit = capabilities.includes('manage_setlists');
      return {
        eventId,
        // Rascunho é invisível para quem não edita (US03).
        ...(await setlists.readState(setlistId, canEdit)),
        canEdit,
        canPublish: capabilities.includes('publish_setlists'),
      };
    });
  }

  /** Última revisão publicada, para quem participa do ministério ou foi convidado a tocar. */
  published(userId: string, eventId: string) {
    const { transactions, events, setlists } = this.deps;
    return transactions.run(async () => {
      const { event } = await events.open(userId, eventId, 'read');
      return { event, revision: await setlists.latestRevision(seriesIdOf(event)) };
    });
  }

  /**
   * Sem `moments` ou `momentsType`, quem grava é um cliente que não os conhece: vale o que o
   * rascunho já tinha (BR75, BR76).
   */
  async saveDraft(
    userId: string,
    eventId: string,
    ifMatch: string | undefined,
    draft: SetlistDraft,
  ): Promise<SetlistState> {
    const { setlists, transactions } = this.deps;
    await transactions.run(async () => {
      const event = await this.permitted(userId, eventId, 'manage_setlists');
      if (ifMatch === undefined) {
        throw new ApplicationError('precondition-required', 'precondition-required');
      }
      const setlistId = seriesIdOf(event);
      const version = await setlists.lock(setlistId);
      if (ifMatch !== etagOf(version)) {
        throw new ApplicationError('precondition-failed', 'stale-draft');
      }
      const saved = await setlists.draft(setlistId);
      const { momentsType = saved.momentsType, moments } = draft;
      const misplaced = checkMomentNames(event.type, { ...draft, momentsType });
      if (misplaced) throw new ApplicationError('invalid', misplaced);
      await this.requireUsable(draft.items, saved.items);
      const items = keepUnsentNotes(draft.items, saved.items);
      await setlists.replaceDraft(
        setlistId,
        moments
          ? tidyMoments({ items, moments, momentsType })
          : keepEmptyMoments({ ...saved, momentsType }, items),
      );
    });
    return this.state(userId, eventId);
  }

  /** A mesma chave de idempotência nunca cria uma segunda revisão. */
  async publish(userId: string, eventId: string, idempotencyKey: string): Promise<SetlistState> {
    const { setlists, transactions, clock, ids } = this.deps;
    await transactions.run(async () => {
      const setlistId = seriesIdOf(await this.permitted(userId, eventId, 'publish_setlists'));
      await setlists.lock(setlistId);
      if (await setlists.wasPublished(setlistId, idempotencyKey)) return;
      const result = publishRevision({
        draft: await setlists.draft(setlistId),
        previous: await setlists.latestRevision(setlistId),
        id: ids.next(),
        publishedAt: clock.now().toISOString(),
        publishedBy: userId,
      });
      if (!result.ok) throw new ApplicationError('invalid', result.error);
      await setlists.insertRevision(setlistId, result.value, idempotencyKey);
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
