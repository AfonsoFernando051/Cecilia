import { isEventEditable } from '@missa/domain';
import type { MinistryEvent } from '@missa/domain';
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  PreconditionFailedException,
} from '@nestjs/common';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { MinistryAccess } from '../ministries';
import {
  cancelScheduledEvent,
  findEvent,
  insertEvent,
  listEvents,
  updateScheduledEvent,
} from './event-store';
import type { EventFields, Linked, NewEvent } from './event-store';
import { findOrCreateLocation, searchLocations } from './location-store';
import type { EventLocation } from './location-store';

/** Validador forte do evento para `If-Match` (concorrência otimista). */
export const etagOf = (event: MinistryEvent) => `"${event.version}"`;

function refusal(current: MinistryEvent) {
  return isEventEditable(current)
    ? new PreconditionFailedException('stale-event')
    : new ConflictException('event-cancelled');
}

/** Troca o texto digitado pelo local do ministério, com o nome que ele já tem. */
async function atLocation<Fields extends EventFields>(
  tx: Queryable,
  ministryId: string,
  fields: Fields,
): Promise<Linked<Fields>> {
  const location = await findOrCreateLocation(tx, ministryId, fields.location);
  return { ...fields, location: location.name, locationId: location.id };
}

@Injectable()
export class Events {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(MinistryAccess) private readonly access: MinistryAccess,
  ) {}

  async list(userId: string, ministryId: string): Promise<MinistryEvent[]> {
    await this.access.requireMember(userId, ministryId);
    return listEvents(this.database, ministryId);
  }

  async get(userId: string, eventId: string): Promise<MinistryEvent> {
    const event = await findEvent(this.database, eventId);
    if (!event) throw new NotFoundException();
    await this.access.requireMember(userId, event.ministryId);
    return event;
  }

  /** Sugestões para o campo "Local", só do ministério indicado. */
  async locations(userId: string, ministryId: string, search: string): Promise<EventLocation[]> {
    await this.access.requireCapability(userId, ministryId, 'manage_events');
    return searchLocations(this.database, ministryId, search);
  }

  async create(userId: string, event: NewEvent): Promise<MinistryEvent> {
    await this.access.requireCapability(userId, event.ministryId, 'manage_events');
    // O local novo só existe se o evento for gravado.
    return this.database.transaction(async (tx) =>
      insertEvent(tx, await atLocation(tx, event.ministryId, event), userId),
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
      throw new HttpException('precondition-required', HttpStatus.PRECONDITION_REQUIRED);
    }
    if (!isEventEditable(event) || ifMatch !== etagOf(event)) throw refusal(event);
    return this.database.transaction(async (tx) => {
      // Texto intocado mantém o vínculo e a grafia que o evento já mostra.
      const linked =
        fields.location === event.location
          ? { ...fields, locationId: null }
          : await atLocation(tx, event.ministryId, fields);
      const updated = await updateScheduledEvent(tx, eventId, event.version, linked);
      if (updated) return updated;
      // Sem linha: alguém mudou o evento entre a leitura e a gravação. A releitura usa a
      // própria transação, porque pedir outra conexão pode esgotar o pool. A exceção também
      // desfaz um local que acabou de ser criado.
      const current = await findEvent(tx, eventId);
      throw current ? refusal(current) : new NotFoundException();
    });
  }

  /** Repetir o cancelamento não muda nada. */
  async cancel(userId: string, eventId: string): Promise<MinistryEvent> {
    await this.manageable(userId, eventId);
    return (await cancelScheduledEvent(this.database, eventId)) ?? this.get(userId, eventId);
  }

  private async manageable(userId: string, eventId: string): Promise<MinistryEvent> {
    const event = await this.get(userId, eventId);
    await this.access.requireCapability(userId, event.ministryId, 'manage_events');
    return event;
  }
}
