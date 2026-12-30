import type { Roster, RosterInvitation, RosterReply } from '@missa/api-client';
import {
  checkRosterAnswer,
  checkRosterChange,
  cleanRosterFunctions,
  type MinistryEvent,
  type RosterEntry,
  type RosterFunction,
  type RosterFunctions,
  ROSTER_REASON_KEPT_DAYS,
} from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type { RosterEvents, RosterMinistries, RosterRepository } from './ports';

export interface RostersDependencies {
  readonly rosters: RosterRepository;
  readonly events: RosterEvents;
  readonly ministries: RosterMinistries;
  readonly transactions: Transactions;
  readonly clock: Clock;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const byName = (one: RosterEntry, other: RosterEntry) =>
  one.displayName.localeCompare(other.displayName, 'pt-BR');

/** A escala de cada data do evento: quem toca e canta, e se cada pessoa vai (BR59, ADR-054). */
export class Rosters {
  constructor(private readonly deps: RostersDependencies) {}

  async of(userId: string, eventId: string): Promise<Roster> {
    return this.shownTo(userId, await this.deps.events.get(userId, eventId));
  }

  /** Põe alguém do ministério na escala ou troca as funções, sem mexer na resposta já dada. */
  assign(
    userId: string,
    eventId: string,
    memberId: string,
    functions: RosterFunctions,
  ): Promise<Roster> {
    return this.deps.transactions.run(async () => {
      const event = await this.changeable(userId, eventId);
      const members = await this.deps.ministries.activeMembers(event.ministryId);
      if (!members.some((member) => member.userId === memberId)) {
        throw new ApplicationError('invalid', 'not-a-member');
      }
      const cleaned = cleanRosterFunctions(functions);
      if (!cleaned.ok) throw new ApplicationError('invalid', cleaned.error);
      const isNew = !(await this.deps.rosters.entriesOf(eventId)).some(
        (entry) => entry.userId === memberId,
      );
      await this.deps.rosters.assign({
        eventId,
        userId: memberId,
        assignedBy: userId,
        ...cleaned.value,
      });
      // Quem se escala já está dizendo que vai.
      if (isNew && memberId === userId) {
        await this.deps.rosters.answer(eventId, userId, 'going', null);
      }
      return this.shownTo(userId, event);
    });
  }

  /** Tirar quem já não está na escala não muda nada. */
  remove(userId: string, eventId: string, memberId: string): Promise<Roster> {
    return this.deps.transactions.run(async () => {
      const event = await this.changeable(userId, eventId);
      await this.deps.rosters.remove(eventId, memberId);
      return this.shownTo(userId, event);
    });
  }

  answer(userId: string, eventId: string, { answer, reason }: RosterReply): Promise<Roster> {
    return this.deps.transactions.run(async () => {
      const event = await this.deps.events.get(userId, eventId, 'read');
      const refusal = checkRosterAnswer(event, this.deps.clock.now());
      if (refusal) throw new ApplicationError('conflict', refusal);
      const kept = answer === 'not_going' ? reason?.trim() || null : null;
      if (!(await this.deps.rosters.answer(eventId, userId, answer, kept))) {
        throw new ApplicationError('not-found', 'not-on-roster');
      }
      return this.shownTo(userId, event);
    });
  }

  async pendingOf(userId: string): Promise<RosterInvitation[]> {
    const unanswered = await this.deps.rosters.unansweredOf(userId);
    if (unanswered.length === 0) return [];
    const byEvent = new Map(unanswered.map((entry) => [entry.eventId, entry]));
    const events = await this.deps.events.upcomingOf(userId, [...byEvent.keys()]);
    return events.flatMap((event) => {
      const entry = byEvent.get(event.id);
      if (!entry) return [];
      const { functions, customFunctions } = entry;
      return [{ event, functions, customFunctions }];
    });
  }

  /** O que a própria pessoa faz neste evento, para as anotações dela virem em destaque (BR70). */
  functionsInSeries(userId: string, seriesId: string): Promise<RosterFunction[]> {
    return this.deps.rosters.functionsInSeries(userId, seriesId);
  }

  eraseOf(userId: string): Promise<void> {
    return this.deps.rosters.eraseOf(userId);
  }

  /** O motivo só serve para montar a escala: passado o prazo, não há por que guardá-lo. */
  forgetOldReasons(): Promise<void> {
    const kept = ROSTER_REASON_KEPT_DAYS * DAY_MS;
    return this.deps.rosters.forgetReasons(new Date(this.deps.clock.now().getTime() - kept));
  }

  /** O evento travado contra mudanças: não é cancelado nem sai da agenda enquanto se escala. */
  private async changeable(userId: string, eventId: string): Promise<MinistryEvent> {
    const event = await this.deps.events.get(userId, eventId, 'read');
    if (!(await this.manages(userId, event))) throw new ApplicationError('forbidden');
    const refusal = checkRosterChange(event, this.deps.clock.now());
    if (refusal) throw new ApplicationError('conflict', refusal);
    return event;
  }

  private async manages(userId: string, { ministryId }: MinistryEvent): Promise<boolean> {
    const capabilities = await this.deps.ministries.capabilitiesOf(userId, ministryId);
    return capabilities.includes('manage_events');
  }

  /** Só quem participa hoje aparece; o motivo, só para quem monta a escala e para a pessoa. */
  private async shownTo(userId: string, event: MinistryEvent): Promise<Roster> {
    const manages = await this.manages(userId, event);
    const members = await this.deps.ministries.activeMembers(event.ministryId);
    const names = new Map(members.map((member) => [member.userId, member.displayName]));
    const entries = (await this.deps.rosters.entriesOf(event.id)).flatMap((entry) => {
      const displayName = names.get(entry.userId);
      if (displayName === undefined) return [];
      const { functions, customFunctions, answer } = entry;
      const reason = manages || entry.userId === userId ? entry.reason : null;
      return [{ userId: entry.userId, displayName, functions, customFunctions, answer, reason }];
    });
    return {
      entries: entries.sort(byName),
      usedFunctions: manages ? await this.deps.rosters.customFunctionsBy(userId) : [],
    };
  }
}
