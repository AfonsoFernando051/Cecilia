import {
  checkRosterAnswer,
  checkRosterChange,
  cleanRosterFunctions,
  type MinistryEvent,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { Roster, RostersApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';
import type { StoredRosterEntry } from '../fixtures/rosters';

/** A data mudou: todos respondem de novo, menos quem a mudou (BR59). */
export function askRosterAgain(ctx: MockContext, eventId: string): void {
  const { rosters } = ctx.db();
  const changedBy = ctx.requireUser().id;
  const entries = rosters.get(eventId);
  if (!entries) return;
  rosters.set(
    eventId,
    entries.map((entry) =>
      entry.userId === changedBy ? entry : { ...entry, answer: 'pending', reason: null },
    ),
  );
}

/** A escala no servidor simulado, com as mesmas recusas do real (BR59). */
export function createRostersApi(ctx: MockContext): RostersApi {
  const entriesOf = (eventId: string) => ctx.db().rosters.get(eventId) ?? [];
  const save = (eventId: string, entries: StoredRosterEntry[]) =>
    ctx.db().rosters.set(eventId, entries);

  const findEvent = (eventId: string): MinistryEvent => {
    const event = ctx.db().events.find(({ id }) => id === eventId);
    if (!event) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return event;
  };

  const activeMembers = (ministryId: string) =>
    ctx.requireMembership(ministryId).members.filter(({ status }) => status === 'active');

  const changeable = (eventId: string): MinistryEvent => {
    const event = findEvent(eventId);
    ctx.requireCapability(event.ministryId, 'manage_events');
    const refusal = checkRosterChange(event, ctx.now());
    if (refusal) throw new ApiError('conflict', refusal);
    return event;
  };

  const shown = ({ id, ministryId }: MinistryEvent): Roster => {
    const viewer = ctx.requireUser().id;
    const manages = ctx.can(ministryId, 'manage_events');
    const entries = activeMembers(ministryId).flatMap(({ userId, displayName }) => {
      const entry = entriesOf(id).find((stored) => stored.userId === userId);
      if (!entry) return [];
      const { functions, customFunctions, answer } = entry;
      const reason = manages || userId === viewer ? entry.reason : null;
      return [{ userId, displayName, functions, customFunctions, answer, reason }];
    });
    const created = [...ctx.db().rosters.values()]
      .flat()
      .filter(({ assignedBy }) => assignedBy === viewer)
      .flatMap(({ customFunctions }) => customFunctions);
    return copy({
      entries: entries.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR')),
      usedFunctions: manages ? [...new Set(created)].sort() : [],
    });
  };

  return {
    async get(eventId) {
      await ctx.simulate();
      return shown(findEvent(eventId));
    },
    async assign(eventId, userId, functions) {
      await ctx.simulate();
      const event = changeable(eventId);
      if (!activeMembers(event.ministryId).some((member) => member.userId === userId)) {
        throw new ApiError('validation', 'not-a-member');
      }
      const cleaned = cleanRosterFunctions(functions);
      if (!cleaned.ok) throw new ApiError('validation', cleaned.error);
      const entries = entriesOf(eventId);
      const assignedBy = ctx.requireUser().id;
      const known = entries.find((entry) => entry.userId === userId);
      const entry: StoredRosterEntry = known ?? {
        userId,
        functions: [],
        customFunctions: [],
        answer: userId === assignedBy ? 'going' : 'pending',
        reason: null,
        assignedBy,
      };
      save(eventId, [
        ...entries.filter((other) => other.userId !== userId),
        { ...entry, ...cleaned.value },
      ]);
      return shown(event);
    },
    async remove(eventId, userId) {
      await ctx.simulate();
      const event = changeable(eventId);
      save(
        eventId,
        entriesOf(eventId).filter((entry) => entry.userId !== userId),
      );
      return shown(event);
    },
    async answer(eventId, { answer, reason }) {
      await ctx.simulate();
      const event = findEvent(eventId);
      const refusal = checkRosterAnswer(event, ctx.now());
      if (refusal) throw new ApiError('conflict', refusal);
      const viewer = ctx.requireUser().id;
      const entries = entriesOf(eventId);
      if (!entries.some(({ userId }) => userId === viewer)) {
        throw new ApiError('not_found', 'not-on-roster');
      }
      const kept = answer === 'not_going' ? reason?.trim() || null : null;
      save(
        eventId,
        entries.map((entry) =>
          entry.userId === viewer ? { ...entry, answer, reason: kept } : entry,
        ),
      );
      return shown(event);
    },
    async pending() {
      await ctx.simulate();
      const viewer = ctx.requireUser().id;
      const db = ctx.db();
      const waiting = db.events.flatMap((event) => {
        const entry = entriesOf(event.id).find(({ userId }) => userId === viewer);
        const member = db.memberships
          .get(event.ministryId)
          ?.members.some(({ userId, status }) => userId === viewer && status === 'active');
        if (entry?.answer !== 'pending' || !member || checkRosterAnswer(event, ctx.now()))
          return [];
        const { functions, customFunctions } = entry;
        return [{ event, functions, customFunctions }];
      });
      return copy(waiting.sort((a, b) => a.event.startsAt.localeCompare(b.event.startsAt)));
    },
  };
}
