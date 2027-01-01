import {
  checkAnotherEventDate,
  checkEventDates,
  checkEventFinish,
  checkEventPeriod,
  checkRehearsalConversion,
  isEventEditable,
  isEventFinished,
  detachesFromRule,
  seriesIdOf,
  rosterAnswersExpire,
} from '@missa/domain';
import type { MinistryEvent } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import { hostedSeriesOf } from './hosted-series';
import type {
  DateMove,
  EventDate,
  EventFields,
  EventGuestRepository,
  EventLocation,
  EventRepository,
  EventRosters,
  Linked,
  LocationRepository,
  MinistryAuthorization,
  NewEvent,
  RehearsalSetlists,
} from './ports';

/** Validador forte do evento para `If-Match` (concorrência otimista). */
export const etagOf = (event: MinistryEvent) => `"${event.version}"`;

function refusal(current: MinistryEvent) {
  return isEventEditable(current)
    ? new ApplicationError('precondition-failed', 'stale-event')
    : new ApplicationError('conflict', 'event-cancelled');
}

/** A ocorrência de uma repetição tem repertório próprio e segue a regra do ministério (BR43). */
function requireStandalone(event: MinistryEvent) {
  if (event.recurrenceId) throw new ApplicationError('conflict', 'recurring-event');
}

function requireValid(error: string | null) {
  if (error) throw new ApplicationError('invalid', error);
}

/** Só o retiro tem término, depois do início (ADR-025). */
const requirePeriod = (event: Parameters<typeof checkEventPeriod>[0]) =>
  requireValid(checkEventPeriod(event));

export interface EventsDependencies {
  readonly events: EventRepository;
  readonly locations: LocationRepository;
  readonly rosters: EventRosters;
  readonly setlists: RehearsalSetlists;
  readonly guests: Pick<EventGuestRepository, 'isGuest'>;
  readonly access: MinistryAuthorization;
  readonly transactions: Transactions;
  readonly clock: Clock;
}

/** O evento e como a pessoa chegou a ele: pelo ministério ou por um convite (BR62). */
export interface OpenedEvent {
  readonly event: MinistryEvent;
  readonly guest: boolean;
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
   * O evento para ler, também para quem foi convidado a tocar nele (BR62). Tudo que escreve, ou
   * mostra algo do ministério, usa `get`, que recusa o convidado.
   */
  async open(userId: string, eventId: string, lock?: 'read'): Promise<OpenedEvent> {
    const event = requireFound(await this.deps.events.find(eventId, lock));
    if (await this.isMember(userId, event.ministryId)) return { event, guest: false };
    if (await this.deps.guests.isGuest(hostedSeriesOf(event), userId)) {
      return { event, guest: true };
    }
    throw new ApplicationError('forbidden');
  }

  /** Dos eventos, os que ainda vão acontecer em ministérios de que a pessoa participa hoje. */
  async upcomingOf(userId: string, eventIds: readonly string[]): Promise<MinistryEvent[]> {
    const events = await this.deps.events.upcoming(eventIds, this.deps.clock.now());
    const ministryIds = [...new Set(events.map(({ ministryId }) => ministryId))];
    const allowed = new Set<string>();
    for (const ministryId of ministryIds) {
      if (await this.isMember(userId, ministryId)) allowed.add(ministryId);
    }
    return events.filter(({ ministryId }) => allowed.has(ministryId));
  }

  /**
   * O evento sem conferir se a conta participa do ministério. Só para o repertório
   * compartilhado, depois de validar o link, que é a autorização (ADR-041).
   */
  findBehindShareLink(eventId: string): Promise<MinistryEvent | null> {
    return this.deps.events.find(eventId);
  }

  /** Sugestões para o campo "Local", só do ministério indicado. */
  async locations(userId: string, ministryId: string, search: string): Promise<EventLocation[]> {
    await this.deps.access.requireCapability(userId, ministryId, 'manage_events');
    return this.deps.locations.search(ministryId, search);
  }

  /**
   * Cria o evento e, com `otherDates`, as outras datas dele, que dividem o repertório (BR39). Ou
   * entram todas ou nenhuma. Devolve a primeira.
   */
  async create(
    userId: string,
    event: NewEvent,
    otherDates: readonly EventDate[] = [],
  ): Promise<MinistryEvent> {
    await this.deps.access.requireCapability(userId, event.ministryId, 'manage_events');
    const dates = [event, ...otherDates];
    for (const date of dates) requirePeriod({ ...event, ...date });
    requireValid(checkEventDates(dates.map(({ startsAt }) => startsAt)));
    return this.deps.transactions.run(async () => {
      // O local novo só existe se o evento for gravado.
      const located = await this.atLocation(event.ministryId, event);
      const first = await this.deps.events.insert(located, userId);
      for (const date of otherDates) await this.deps.events.insertDate(first.id, date);
      return first;
    });
  }

  /**
   * O mesmo evento em mais uma data (BR39), com o repertório, o título, o fuso e o local que ele já
   * tem. Vale também depois que as outras passaram, como no retiro que volta todo semestre.
   */
  async addDate(userId: string, eventId: string, date: EventDate): Promise<MinistryEvent> {
    return this.deps.transactions.run(async () => {
      const event = await this.manageable(userId, eventId, 'write');
      if (!isEventEditable(event)) throw new ApplicationError('conflict', 'event-cancelled');
      requireStandalone(event);
      requirePeriod({ ...event, ...date });
      const dates = await this.deps.events.lockDates(seriesIdOf(event));
      requireValid(checkAnotherEventDate(dates, date.startsAt));
      return this.deps.events.insertDate(eventId, date);
    });
  }

  /**
   * Muda os campos editáveis a partir da versão que a pessoa abriu. O título é do evento inteiro e
   * muda em todas as datas; o resto vale só para esta (BR39).
   */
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
      const linked = await this.relocated(event, fields);
      const renamed = fields.title !== event.title;
      if (renamed || Date.parse(fields.startsAt) !== Date.parse(event.startsAt)) {
        // Antes de gravar esta: duas edições de datas diferentes não ficam uma esperando a outra.
        const dates = await this.deps.events.lockDates(seriesIdOf(event));
        const others = dates.filter(({ id }) => id !== eventId);
        requireValid(checkAnotherEventDate(others, fields.startsAt));
      }
      const updated = await this.deps.events.updateScheduled(eventId, event.version, {
        ...linked,
        type: event.type,
        detachesFromRule: detachesFromRule(event, linked),
      });
      if (updated) {
        if (renamed) await this.deps.events.renameOtherDates(updated);
        if (rosterAnswersExpire(event, updated, this.deps.clock.now()))
          await this.deps.rosters.askAgain([eventId], userId);
        return updated;
      }
      // Sem linha: alguém mudou o evento entre a leitura e a gravação. A releitura acontece
      // na mesma transação, e a exceção também desfaz um local que acabou de ser criado.
      const current = await this.deps.events.find(eventId);
      throw current ? refusal(current) : new ApplicationError('not-found');
    });
  }

  /**
   * O ensaio passa a ser a missa, o retiro ou o casamento que ele prepara, com os campos dados
   * (BR77). O tipo vem dos momentos do repertório, e não de quem pede.
   */
  convertRehearsal(
    userId: string,
    eventId: string,
    ifMatch: string | undefined,
    fields: EventFields,
  ): Promise<MinistryEvent> {
    return this.deps.transactions.run(async () => {
      const event = await this.manageable(userId, eventId, 'write');
      if (ifMatch === undefined) {
        throw new ApplicationError('precondition-required', 'precondition-required');
      }
      if (!isEventEditable(event) || ifMatch !== etagOf(event)) throw refusal(event);
      const dates = await this.deps.events.lockDates(seriesIdOf(event));
      const refused = checkRehearsalConversion(event, dates.length, this.deps.clock.now());
      if (refused) throw new ApplicationError('conflict', refused);
      const type = await this.deps.setlists.convert(seriesIdOf(event));
      requirePeriod({ ...fields, type });
      const linked = await this.relocated(event, fields);
      const converted = requireFound(
        await this.deps.events.updateScheduled(eventId, event.version, {
          ...linked,
          type,
          detachesFromRule: false,
        }),
      );
      if (rosterAnswersExpire(event, converted, this.deps.clock.now()))
        await this.deps.rosters.askAgain([eventId], userId);
      return converted;
    });
  }

  /**
   * Leva todas as datas do evento, com o repertório, que é um só (BR03, BR39). A escala fica para
   * trás: é das pessoas da origem, e o motivo de quem não vai é só para quem a gerencia (BR59).
   */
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
      requireStandalone(event);
      if (event.ministryId === destinationId) {
        throw new ApplicationError('invalid', 'event-transfer-same-ministry');
      }
      await this.deps.access.requireCapability(userId, destinationId, 'manage_events');
      const moves: DateMove[] = [];
      for (const date of await this.deps.events.lockDates(seriesIdOf(event))) {
        const location = await this.deps.locations.findOrCreate(destinationId, date.location);
        moves.push({ eventId: date.id, locationId: location.id });
      }
      await this.deps.rosters.discard(moves.map((move) => move.eventId));
      const moved = await this.deps.events.moveDates(destinationId, moves);
      return requireFound(moved.find(({ id }) => id === eventId));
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

  private async isMember(userId: string, ministryId: string): Promise<boolean> {
    try {
      await this.deps.access.requireMember(userId, ministryId);
      return true;
    } catch (error) {
      if (error instanceof ApplicationError) return false;
      throw error;
    }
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

  /** Na edição: texto intocado mantém o vínculo e a grafia que o evento já mostra. */
  private async relocated(event: MinistryEvent, fields: EventFields): Promise<Linked<EventFields>> {
    return fields.location === event.location
      ? { ...fields, locationId: null }
      : this.atLocation(event.ministryId, fields);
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
