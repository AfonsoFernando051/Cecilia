import type {
  EventGuests as EventGuestsDto,
  EventInvitationPreview,
  GuestEvent,
} from '@missa/api-client';
import { guestInvitationRefusal, type MinistryEvent } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import { hostedSeriesOf } from './hosted-series';
import type {
  EventGuestRepository,
  EventHosts,
  EventRepository,
  GuestCodes,
  MinistryAuthorization,
  StoredGuestLink,
} from './ports';

export interface EventGuestsDependencies {
  readonly guests: EventGuestRepository;
  readonly events: Pick<EventRepository, 'find'>;
  readonly access: MinistryAuthorization;
  readonly hosts: EventHosts;
  readonly codes: GuestCodes;
  readonly transactions: Transactions;
  readonly clock: Clock;
}

const invitationNotFound = () => new ApplicationError('not-found', 'event-invitation-not-found');

/**
 * Convites por link para tocar num evento (BR62, ADR-055). Quem aceita lê aquele evento e o
 * repertório publicado, sem entrar no ministério.
 */
export class EventGuests {
  constructor(private readonly deps: EventGuestsDependencies) {}

  of(userId: string, eventId: string): Promise<EventGuestsDto> {
    return this.deps.transactions.run(async () => {
      const series = hostedSeriesOf(await this.managed(userId, eventId, 'read'));
      return {
        activeLinks: await this.deps.guests.countLinks(series),
        guests: await this.deps.guests.guestsOf(series),
      };
    });
  }

  /** Mais um link; os anteriores continuam valendo. O código sai só nesta resposta. */
  createLink(userId: string, eventId: string): Promise<{ readonly code: string }> {
    const { transactions, guests, codes } = this.deps;
    return transactions.run(async () => {
      const event = await this.managed(userId, eventId, 'read');
      this.requireOpen(event);
      const code = codes.create();
      await guests.insertLink({
        ...hostedSeriesOf(event),
        eventId,
        codeHash: codes.hash(code),
        createdBy: userId,
      });
      return { code };
    });
  }

  /** Desativa os links de todas as datas; quem já aceitou continua. */
  stopLinks(userId: string, eventId: string): Promise<void> {
    return this.deps.transactions.run(async () => {
      const event = await this.managed(userId, eventId, 'write');
      await this.deps.guests.removeLinks(hostedSeriesOf(event));
    });
  }

  /** A coordenação tira qualquer convidado; o convidado sai sozinho. Repetir não muda nada. */
  remove(userId: string, eventId: string, guestId: string): Promise<void> {
    const { transactions, guests, events } = this.deps;
    return transactions.run(async () => {
      if (userId === guestId) {
        const event = await events.find(eventId, 'write');
        if (!event) throw new ApplicationError('not-found');
        return guests.leave(hostedSeriesOf(event), userId);
      }
      const event = await this.managed(userId, eventId, 'write');
      return guests.markRemoved(hostedSeriesOf(event), guestId);
    });
  }

  /** O convite como a pessoa o vê antes de decidir; não muda nada nem dá acesso. */
  async preview(code: string): Promise<EventInvitationPreview> {
    const { event } = await this.invited(code);
    const { title, type, startsAt, endDate, endTime, timezone, location } = event;
    return {
      host: await this.deps.hosts.sharingName(event.ministryId),
      event: { title, type, startsAt, endDate, endTime, timezone, location },
    };
  }

  accept(userId: string, code: string): Promise<MinistryEvent> {
    const { transactions, guests } = this.deps;
    return transactions.run(async () => {
      const { link, event } = await this.invited(code, 'write');
      // Quem já é do ministério não precisa do convite.
      if (await this.isMember(userId, event.ministryId)) return event;
      const series = hostedSeriesOf(event);
      const removedAt = await guests.removedAt(series, userId);
      if (removedAt && link.createdAt <= removedAt) {
        throw new ApplicationError('conflict', 'guest-removed');
      }
      await guests.admit(series, userId);
      return event;
    });
  }

  /** Os eventos em que a pessoa é convidada, menos os de um ministério em que ela já entrou. */
  async mine(userId: string): Promise<GuestEvent[]> {
    const events = await this.deps.guests.eventsOf(userId);
    const hosts = new Map<string, GuestEvent['host'] | null>();
    for (const ministryId of new Set(events.map((event) => event.ministryId))) {
      const member = await this.isMember(userId, ministryId);
      hosts.set(ministryId, member ? null : await this.deps.hosts.sharingName(ministryId));
    }
    return events.flatMap((event) => {
      const host = hosts.get(event.ministryId);
      return host ? [{ event, host }] : [];
    });
  }

  eraseOf(userId: string): Promise<void> {
    return this.deps.guests.eraseOf(userId);
  }

  /** Um link desativado, ou de evento que mudou de ministério, responde como se não existisse. */
  private async invited(
    code: string,
    lock?: 'write',
  ): Promise<{ readonly link: StoredGuestLink; readonly event: MinistryEvent }> {
    const { guests, codes, events } = this.deps;
    const hash = codes.hash(code);
    const found = await guests.linkByCodeHash(hash);
    const event = found && (await events.find(found.eventId, lock));
    // Lido de novo depois da trava: o link pode ter sido desativado enquanto isso.
    const link = lock ? await guests.linkByCodeHash(hash) : found;
    if (!link || !event || event.ministryId !== link.ministryId) throw invitationNotFound();
    this.requireOpen(event);
    return { link, event };
  }

  private requireOpen(event: MinistryEvent) {
    const refusal = guestInvitationRefusal(event, this.deps.clock.now());
    if (refusal) throw new ApplicationError('conflict', refusal);
  }

  private async managed(userId: string, eventId: string, lock: 'read' | 'write') {
    const event = await this.deps.events.find(eventId, lock);
    if (!event) throw new ApplicationError('not-found');
    await this.deps.access.requireCapability(userId, event.ministryId, 'manage_events');
    return event;
  }

  private async isMember(userId: string, ministryId: string): Promise<boolean> {
    try {
      await this.deps.access.requireMember(userId, ministryId);
      return true;
    } catch (error) {
      if (error instanceof ApplicationError) return false;
      throw error;
    }
  }
}
