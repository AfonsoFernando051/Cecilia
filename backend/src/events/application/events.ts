import {
  checkEventFinish,
  checkEventPeriod,
  isEventEditable,
  isEventFinished,
} from '@missa/domain';
import type { MinistryEvent } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type {
  EventFields,
  EventLocation,
  EventRepository,
  Linked,
  LocationRepository,
  MinistryAuthorization,
  NewEvent,
} from './ports';

/** Validador forte do evento para `If-Match` (concorrência otimista). */
export const etagOf = (event: MinistryEvent) => `"${event.version}"`;

function refusal(current: MinistryEvent) {
  return isEventEditable(current)
    ? new ApplicationError('precondition-failed', 'stale-event')
    : new ApplicationError('conflict', 'event-cancelled');
}

/** Só o retiro tem término, depois do início (ADR-025). */
function requirePeriod(event: Parameters<typeof checkEventPeriod>[0]) {
  const error = checkEventPeriod(event);
  if (error) throw new ApplicationError('invalid', error);
}

export interface EventsDependencies {
  readonly events: EventRepository;
  readonly locations: LocationRepository;
  readonly access: MinistryAuthorization;
  readonly transactions: Transactions;
  readonly clock: Clock;
}

export class Events {
  constructor(private readonly deps: EventsDependencies) {}

  async list(userId: string, ministryId: string): Promise<MinistryEvent[]> {
    await this.deps.access.requireMember(userId, ministryId);
    return this.deps.events.list(ministryId);
  }

  async get(userId: string, eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent> {
    const event = requireFound(await this.deps.events.find(eventId, lock));
    await this.deps.access.requireMember(userId, event.ministryId);
    return event;
  }

  /**
   * O evento sem conferir se a conta participa do ministério. Só para o repertório
   * compartilhado, depois de validar o link, que é a autorização (ADR-040).
   */
  findBehindShareLink(eventId: string): Promise<MinistryEvent | null> {
    return this.deps.events.find(eventId);
  }

  /** Sugestões para o campo "Local", só do ministério indicado. */
  async locations(userId: string, ministryId: string, search: string): Promise<EventLocation[]> {
    await this.deps.access.requireCapability(userId, ministryId, 'manage_events');
    return this.deps.locations.search(ministryId, search);
  }

  async create(userId: string, event: NewEvent): Promise<MinistryEvent> {
    await this.deps.access.requireCapability(userId, event.ministryId, 'manage_events');
    requirePeriod(event);
    // O local novo só existe se o evento for gravado.
    return this.deps.transactions.run(async () =>
      this.deps.events.insert(await this.atLocation(event.ministryId, event), userId),
    );
  }

  /** Muda os campos editáveis a partir da versão que a pessoa abriu. */
  async update(
    userId: string,
    eventId: string,
    ifMatch: string | undefined,
    fields: EventFields,
  ): Promise<MinistryEvent> {
    const event = await this.manageable(userId, eventId);
    if (ifMatch === undefined) {
      throw new ApplicationError('precondition-required', 'precondition-required');
    }
    if (!isEventEditable(event) || ifMatch !== etagOf(event)) throw refusal(event);
    requirePeriod({ ...fields, type: event.type });
    return this.deps.transactions.run(async () => {
      // Texto intocado mantém o vínculo e a grafia que o evento já mostra.
      const linked =
        fields.location === event.location
          ? { ...fields, locationId: null }
          : await this.atLocation(event.ministryId, fields);
      const updated = await this.deps.events.updateScheduled(eventId, event.version, linked);
      if (updated) return updated;
      // Sem linha: alguém mudou o evento entre a leitura e a gravação. A releitura acontece
      // na mesma transação, e a exceção também desfaz um local que acabou de ser criado.
      const current = await this.deps.events.find(eventId);
      throw current ? refusal(current) : new ApplicationError('not-found');
    });
  }

  transfer(
    userId: string,
    eventId: string,
    ifMatch: string | undefined,
    destinationId: string,
  ): Promise<MinistryEvent> {
    return this.deps.transactions.run(async () => {
      const event = await this.manageable(userId, eventId, 'write');
      if (event.createdBy !== userId)
        throw new ApplicationError('forbidden', 'event-transfer-creator');
      if (ifMatch === undefined) {
        throw new ApplicationError('precondition-required', 'precondition-required');
      }
      if (!isEventEditable(event) || ifMatch !== etagOf(event)) throw refusal(event);
      if (event.ministryId === destinationId) {
        throw new ApplicationError('invalid', 'event-transfer-same-ministry');
      }
      await this.deps.access.requireCapability(userId, destinationId, 'manage_events');
      const location = await this.deps.locations.findOrCreate(destinationId, event.location);
      const moved = await this.deps.events.moveScheduled(
        event.id,
        event.version,
        destinationId,
        location.id,
      );
      if (!moved) throw refusal(event);
      return moved;
    });
  }

  /** Repetir o cancelamento não muda nada. */
  async cancel(userId: string, eventId: string): Promise<MinistryEvent> {
    return this.deps.transactions.run(async () => {
      const event = await this.manageable(userId, eventId, 'write');
      return (await this.deps.events.cancelScheduled(eventId)) ?? event;
    });
  }

  /**
   * Encerra o evento de um dia que já começou. Sem término fixo, a equipe diz quando acabou
   * (BR18). Repetir não muda nada.
   */
  async finish(userId: string, eventId: string): Promise<MinistryEvent> {
    return this.deps.transactions.run(async () => {
      const event = await this.manageable(userId, eventId, 'write');
      if (!isEventEditable(event)) throw new ApplicationError('conflict', 'event-cancelled');
      if (isEventFinished(event)) return event;
      const now = this.deps.clock.now();
      const error = checkEventFinish(event, now);
      if (error) throw new ApplicationError('invalid', error);
      return (await this.deps.events.finishScheduled(eventId, now)) ?? event;
    });
  }

  private async manageable(
    userId: string,
    eventId: string,
    lock?: 'read' | 'write',
  ): Promise<MinistryEvent> {
    const event = await this.get(userId, eventId, lock);
    await this.deps.access.requireCapability(userId, event.ministryId, 'manage_events');
    return event;
  }

  /** Troca o texto digitado pelo local do ministério, com o nome que ele já tem. */
  private async atLocation<Fields extends EventFields>(
    ministryId: string,
    fields: Fields,
  ): Promise<Linked<Fields>> {
    const location = await this.deps.locations.findOrCreate(ministryId, fields.location);
    return { ...fields, location: location.name, locationId: location.id };
  }
}
