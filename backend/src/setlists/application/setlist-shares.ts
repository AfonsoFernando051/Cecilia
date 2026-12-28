import type { SetlistShareStatus } from '@missa/api-client';
import { seriesIdOf, shareRefusal, type MinistryEvent, type SetlistRevision } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type {
  EventLookup,
  MinistryAuthorization,
  SetlistRepository,
  SetlistShareRepository,
  ShareCodes,
  SharedEvents,
  SharingSources,
} from './ports';

export interface SetlistSharesDependencies {
  readonly shares: SetlistShareRepository;
  readonly setlists: Pick<SetlistRepository, 'latestRevision'>;
  readonly events: Pick<EventLookup, 'get'>;
  readonly sharedEvents: SharedEvents;
  readonly access: MinistryAuthorization;
  readonly sources: SharingSources;
  readonly codes: ShareCodes;
  readonly transactions: Transactions;
  readonly clock: Clock;
  readonly ids: Ids;
}

/** O que o link abre: a última revisão publicada, o evento e quem o compartilhou (BR40). */
export interface SharedSetlist {
  readonly code: string;
  readonly source: { readonly name: string; readonly personal: boolean };
  readonly event: MinistryEvent;
  readonly revision: SetlistRevision;
}

const shareNotFound = () => new ApplicationError('not-found', 'share-not-found');

/**
 * Repertório publicado compartilhado por link com outros ministérios e pessoas (BR40,
 * ADR-041). Quem pode publicar gera e desativa os links; quem tem um link ativo o abre, mesmo
 * sem conta (ADR-052).
 */
export class SetlistShares {
  constructor(private readonly deps: SetlistSharesDependencies) {}

  status(userId: string, eventId: string): Promise<SetlistShareStatus> {
    const { transactions, events, access, shares } = this.deps;
    return transactions.run(async () => {
      const event = await events.get(userId, eventId, 'read');
      const capabilities = await access.capabilitiesOf(userId, event.ministryId);
      const links = await shares.ofEvent(eventId);
      return {
        canShare: capabilities.includes('publish_setlists'),
        activeLinks: links.length,
        sharedSince: links.at(-1)?.createdAt ?? null,
      };
    });
  }

  /** Mais um link; os anteriores continuam valendo. O código sai só nesta resposta. */
  create(userId: string, eventId: string): Promise<{ readonly code: string }> {
    const { transactions, events, access, setlists, shares, codes, clock, ids } = this.deps;
    return transactions.run(async () => {
      const event = await events.get(userId, eventId, 'read');
      await access.requireCapability(userId, event.ministryId, 'publish_setlists');
      const published = await setlists.latestRevision(seriesIdOf(event));
      const refusal = shareRefusal(event, published !== null);
      if (refusal) throw new ApplicationError('conflict', refusal);
      const code = codes.create();
      await shares.insert({
        id: ids.next(),
        eventId,
        ministryId: event.ministryId,
        codeHash: codes.hash(code),
        createdBy: userId,
        createdAt: clock.now().toISOString(),
      });
      return { code };
    });
  }

  /** Desativa todos os links do evento de uma vez. */
  stop(userId: string, eventId: string): Promise<void> {
    const { transactions, events, access, shares } = this.deps;
    return transactions.run(async () => {
      const event = await events.get(userId, eventId, 'write');
      await access.requireCapability(userId, event.ministryId, 'publish_setlists');
      await shares.removeAll(eventId);
    });
  }

  /**
   * O link não diz se existiu: desativado, de evento cancelado ou que mudou de ministério,
   * responde como um código que nunca existiu.
   */
  open(code: string): Promise<SharedSetlist> {
    const { transactions, shares, codes, sharedEvents, setlists, sources } = this.deps;
    return transactions.run(async () => {
      const share = await shares.byCodeHash(codes.hash(code));
      if (!share) throw shareNotFound();
      const event = await sharedEvents.find(share.eventId);
      // As datas do mesmo evento dividem o repertório, que é da primeira (BR39).
      const revision = event ? await setlists.latestRevision(seriesIdOf(event)) : null;
      if (!event || !revision || event.ministryId !== share.ministryId) throw shareNotFound();
      if (shareRefusal(event, true)) throw shareNotFound();
      return { code, source: await sources.nameOf(share.ministryId), event, revision };
    });
  }
}
