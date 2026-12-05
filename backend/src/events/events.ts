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
import { MinistryAccess } from '../ministries';
import {
  cancelScheduledEvent,
  findEvent,
  insertEvent,
  listEvents,
  updateScheduledEvent,
} from './event-store';
import type { EventFields, NewEvent } from './event-store';

/** Validador forte do evento para `If-Match` (concorrência otimista). */
export const etagOf = (event: MinistryEvent) => `"${event.version}"`;

function refusal(current: MinistryEvent) {
  return isEventEditable(current)
    ? new PreconditionFailedException('stale-event')
    : new ConflictException('event-cancelled');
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

  async create(userId: string, event: NewEvent): Promise<MinistryEvent> {
    await this.access.requireCapability(userId, event.ministryId, 'manage_events');
    return insertEvent(this.database, event, userId);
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
    const updated = await updateScheduledEvent(this.database, eventId, event.version, fields);
    // Sem linha: alguém mudou o evento entre a leitura e a gravação.
    if (!updated) throw refusal(await this.get(userId, eventId));
    return updated;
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
