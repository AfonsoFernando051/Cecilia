import {
  checkRecurrenceRule,
  endingBefore,
  generationHorizon,
  isRecurringEventType,
  localDateOf,
  occurrenceDates,
  occurrencesDue,
  RECURRENCE_HORIZON_DAYS,
  RECURRENCES_PER_MINISTRY_MAX,
  rosterAnswersExpire,
  toUtcIso,
} from '@missa/domain';
import type {
  EventRecurrence,
  MinistryEvent,
  RecurrenceEnd,
  RecurrencePattern,
  RecurrenceRule,
} from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type {
  EventGuestRepository,
  LocationRepository,
  MinistryAuthorization,
  OccurrenceFields,
  OccurrenceRepository,
  OccurrenceRosters,
  OccurrenceSetlists,
  RecurrenceRepository,
  StoredOccurrence,
} from './ports';

/** Validador forte da repetição para `If-Match` (concorrência otimista). */
export const recurrenceEtag = (recurrence: EventRecurrence) => `"${recurrence.version}"`;

/** O que o formulário manda ao criar a repetição (BR42). */
export interface RecurrenceInput {
  readonly ministryId: string;
  readonly type: MinistryEvent['type'];
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  readonly startTime: string;
  readonly rule: RecurrenceRule;
}

/** "Esta e as seguintes": a regra nova, que começa em `fromDate` (BR43). */
export interface RecurrenceChange {
  readonly fromDate: string;
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  readonly startTime: string;
  readonly pattern: RecurrencePattern;
  readonly end: RecurrenceEnd;
}

export interface RecurrenceCreated {
  readonly recurrence: EventRecurrence;
  readonly first: MinistryEvent;
}

/** A repetição depois da mudança e quantas ocorrências viraram eventos avulsos. */
export interface RecurrenceChanged {
  readonly recurrence: EventRecurrence;
  readonly released: number;
}

/** O resultado da rotina: só o tipo de cada erro, porque a mensagem pode citar um título. */
export interface GenerationReport {
  readonly failures: readonly string[];
}

export interface EventRecurrencesDependencies {
  readonly recurrences: RecurrenceRepository;
  readonly occurrences: OccurrenceRepository;
  readonly setlists: OccurrenceSetlists;
  readonly rosters: OccurrenceRosters;
  readonly guests: Pick<EventGuestRepository, 'withGuests'>;
  readonly locations: LocationRepository;
  readonly access: MinistryAuthorization;
  readonly transactions: Transactions;
  readonly clock: Clock;
}

function requireValid(error: string | null) {
  if (error) throw new ApplicationError('invalid', error);
}

/** Eventos que se repetem, cada ocorrência com o próprio repertório (BR42, BR43, ADR-043). */
export class EventRecurrences {
  constructor(private readonly deps: EventRecurrencesDependencies) {}

  async list(userId: string, ministryId: string): Promise<EventRecurrence[]> {
    await this.deps.access.requireMember(userId, ministryId);
    return this.deps.recurrences.listActive(ministryId);
  }

  async get(userId: string, recurrenceId: string): Promise<EventRecurrence> {
    const recurrence = requireFound(await this.deps.recurrences.find(recurrenceId));
    await this.deps.access.requireMember(userId, recurrence.ministryId);
    return recurrence;
  }

  /** Grava a regra e as ocorrências dos próximos 90 dias; devolve a primeira. */
  async create(userId: string, input: RecurrenceInput): Promise<RecurrenceCreated> {
    const { access, recurrences, transactions } = this.deps;
    await access.requireCapability(userId, input.ministryId, 'manage_events');
    if (!isRecurringEventType(input.type)) {
      throw new ApplicationError('invalid', 'event-type-not-recurring');
    }
    requireValid(checkRecurrenceRule(input.rule));
    return transactions.run(async () => {
      await recurrences.lockMinistry(input.ministryId);
      if ((await recurrences.countActive(input.ministryId)) >= RECURRENCES_PER_MINISTRY_MAX) {
        throw new ApplicationError('conflict', 'too-many-recurrences');
      }
      const location = await this.deps.locations.findOrCreate(input.ministryId, input.location);
      const recurrence = await recurrences.insert(
        { ...input, location: location.name, locationId: location.id },
        userId,
      );
      const [first] = await this.generate(recurrence);
      // A exceção desfaz a regra e o local novo.
      if (!first) throw new ApplicationError('invalid', 'recurrence-without-occurrences');
      return { recurrence, first };
    });
  }

  /**
   * Troca a regra a partir de `fromDate`: a antiga termina na véspera e as ocorrências que ainda
   * não começaram seguem a nova ou saem dela (BR43).
   */
  change(
    userId: string,
    recurrenceId: string,
    ifMatch: string | undefined,
    change: RecurrenceChange,
  ): Promise<RecurrenceChanged> {
    return this.deps.transactions.run(async () => {
      const current = await this.changeable(userId, recurrenceId, ifMatch, change.fromDate);
      const rule = { startsOn: change.fromDate, pattern: change.pattern, end: change.end };
      requireValid(checkRecurrenceRule(rule));
      const location = await this.deps.locations.findOrCreate(current.ministryId, change.location);
      await this.endRule(current, change.fromDate);
      const next = await this.deps.recurrences.insert(
        {
          ministryId: current.ministryId,
          type: current.type,
          title: change.title,
          location: location.name,
          locationId: location.id,
          timezone: change.timezone,
          startTime: change.startTime,
          rule,
        },
        userId,
      );
      const { started, following } = await this.from(current.id, change.fromDate);
      const lastDate = [...started, ...following].at(-1)?.date ?? change.fromDate;
      const kept = new Set(occurrenceDates(rule, change.fromDate, lastDate));
      // A que já começou passa para a regra nova como estava: assim o dia não ganha outra.
      for (const occurrence of started.filter(({ date }) => kept.has(date))) {
        await this.deps.occurrences.reattach(occurrence.event.id, next.id);
      }
      const moved: string[] = [];
      for (const occurrence of following.filter(({ date }) => kept.has(date))) {
        const { event } = occurrence;
        const fields = followsRule(occurrence)
          ? fieldsOn(occurrence.date, next, location.id)
          : undefined;
        await this.deps.occurrences.reattach(event.id, next.id, fields);
        if (fields && rosterAnswersExpire(event, { ...event, ...fields }, this.deps.clock.now()))
          moved.push(event.id);
      }
      if (moved.length > 0) await this.deps.rosters.askAgain(moved, userId);
      const released = await this.leave(following.filter(({ date }) => !kept.has(date)));
      await this.generate(next);
      return { recurrence: next, released };
    });
  }

  /** "Encerrar a repetição" a partir de `fromDate`, sem regra nova (BR43). */
  end(
    userId: string,
    recurrenceId: string,
    ifMatch: string | undefined,
    fromDate: string,
  ): Promise<RecurrenceChanged> {
    return this.deps.transactions.run(async () => {
      const current = await this.changeable(userId, recurrenceId, ifMatch, fromDate);
      const ended = await this.endRule(current, fromDate);
      const released = await this.leave((await this.from(current.id, fromDate)).following);
      return { recurrence: ended, released };
    });
  }

  /**
   * A rotina: gera as ocorrências que entraram nos 90 dias, uma regra por transação. A regra que
   * falha não segura as outras; ela volta na próxima rodada.
   */
  async generateDue(): Promise<GenerationReport> {
    const due = await this.deps.recurrences.dueForGeneration(RECURRENCE_HORIZON_DAYS);
    const failures: string[] = [];
    for (const recurrenceId of due) {
      try {
        await this.deps.transactions.run(async () => {
          const recurrence = await this.deps.recurrences.find(recurrenceId, 'write');
          if (recurrence && recurrence.endedAt === null) await this.generate(recurrence);
        });
      } catch (error) {
        failures.push(error instanceof Error ? error.name : 'unknown');
      }
    }
    return { failures };
  }

  private async changeable(
    userId: string,
    recurrenceId: string,
    ifMatch: string | undefined,
    fromDate: string,
  ): Promise<EventRecurrence> {
    const recurrence = requireFound(await this.deps.recurrences.find(recurrenceId, 'write'));
    await this.deps.access.requireCapability(userId, recurrence.ministryId, 'manage_events');
    if (ifMatch === undefined) {
      throw new ApplicationError('precondition-required', 'precondition-required');
    }
    if (recurrence.endedAt !== null) throw new ApplicationError('conflict', 'recurrence-ended');
    if (ifMatch !== recurrenceEtag(recurrence)) {
      throw new ApplicationError('precondition-failed', 'stale-recurrence');
    }
    const today = localDateOf(this.deps.clock.now().toISOString(), recurrence.timezone);
    if (fromDate < today) throw new ApplicationError('invalid', 'recurrence-change-in-past');
    return recurrence;
  }

  private endRule(recurrence: EventRecurrence, fromDate: string): Promise<EventRecurrence> {
    return this.deps.recurrences.end(
      recurrence.id,
      endingBefore(recurrence.rule, fromDate),
      this.deps.clock.now(),
    );
  }

  /**
   * As ocorrências a partir da data, travadas: as que já começaram, que são passado e não mudam,
   * e as que ainda vêm.
   */
  private async from(
    recurrenceId: string,
    fromDate: string,
  ): Promise<{ started: StoredOccurrence[]; following: StoredOccurrence[] }> {
    const now = this.deps.clock.now().getTime();
    const occurrences = await this.deps.occurrences.lockFrom(recurrenceId, fromDate);
    const hasStarted = ({ event }: StoredOccurrence) => Date.parse(event.startsAt) <= now;
    return {
      started: occurrences.filter(hasStarted),
      following: occurrences.filter((occurrence) => !hasStarted(occurrence)),
    };
  }

  /**
   * Tira da repetição as ocorrências que saem dela. A intocada é apagada, com o repertório vazio
   * que ela tiver; a que tem repertório ou foi editada à parte fica como evento avulso.
   */
  private async leave(leaving: readonly StoredOccurrence[]): Promise<number> {
    const followers = leaving.filter((occurrence) => !occurrence.detached).map(idOf);
    await this.deps.setlists.discardEmpty(followers);
    const prepared = await this.deps.setlists.withSetlist(followers);
    const scheduled = await this.deps.rosters.withRoster(followers);
    const visited = await this.deps.guests.withGuests(followers);
    const kept = [prepared, scheduled, visited];
    const removed = followers.filter((id) => !kept.some((ids) => ids.has(id)));
    const released = leaving.map(idOf).filter((id) => !removed.includes(id));
    await this.deps.occurrences.remove(removed);
    await this.deps.occurrences.release(released);
    return released.length;
  }

  /**
   * Grava o que falta até o horizonte e diz até onde a regra já foi: o horizonte ou, além dele, a
   * próxima ocorrência. Assim a rotina só volta à regra quando o horizonte passa dessa data.
   */
  private async generate(recurrence: EventRecurrence): Promise<MinistryEvent[]> {
    const now = this.deps.clock.now();
    const due = occurrencesDue(recurrence, now);
    const inserted = await this.deps.occurrences.insertMissing(recurrence.id, due);
    const last = due.at(-1)?.date;
    const horizon = generationHorizon(recurrence.timezone, now);
    const through = last && last > horizon ? last : horizon;
    await this.deps.recurrences.markGenerated(recurrence.id, through, due.length === 0);
    return inserted;
  }
}

const idOf = ({ event }: StoredOccurrence) => event.id;

/** Só a ocorrência que ninguém editou nem cancelou recebe o título, o horário e o local novos. */
const followsRule = ({ event, detached }: StoredOccurrence) =>
  !detached && event.status === 'scheduled';

function fieldsOn(date: string, recurrence: EventRecurrence, locationId: string): OccurrenceFields {
  const startsAt = toUtcIso(date, recurrence.startTime, recurrence.timezone);
  // A API já conferiu o horário (HH:MM): sem ele, é defeito, não recusa.
  if (!startsAt) throw new Error('Recurrence start time is invalid');
  return {
    title: recurrence.title,
    startsAt,
    timezone: recurrence.timezone,
    location: recurrence.location,
    locationId,
  };
}
