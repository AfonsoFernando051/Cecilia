import type { Capability, MinistryEvent, RosterAnswer } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { ApplicationError } from '../../kernel/application/errors';
import type {
  RosterAssignment,
  RosterEvents,
  RosterMinistries,
  RosterRepository,
  StoredRosterEntry,
} from './ports';
import { Rosters } from './rosters';

const mass: MinistryEvent = {
  id: 'mass',
  ministryId: 'choir',
  type: 'mass',
  title: 'Missa das 17h',
  startsAt: '2027-01-10T20:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  finishedAt: null,
  version: 1,
};
const voice = { functions: ['voice'], customFunctions: [] } as const;

class InMemoryRosters implements RosterRepository {
  rows: (StoredRosterEntry & { eventId: string; assignedBy: string | null })[] = [];

  private at = (eventId: string, userId: string) =>
    this.rows.findIndex((row) => row.eventId === eventId && row.userId === userId);

  entriesOf = async (eventId: string) => this.rows.filter((row) => row.eventId === eventId);

  async assign(assignment: RosterAssignment) {
    const index = this.at(assignment.eventId, assignment.userId);
    const { functions, customFunctions } = assignment;
    const known = this.rows[index];
    if (known) this.rows[index] = { ...known, functions, customFunctions };
    else this.rows.push({ ...assignment, answer: 'pending', reason: null });
  }

  async remove(eventId: string, userId: string) {
    this.rows = this.rows.filter((row) => row.eventId !== eventId || row.userId !== userId);
  }

  async answer(eventId: string, userId: string, answer: RosterAnswer, reason: string | null) {
    const index = this.at(eventId, userId);
    const known = this.rows[index];
    if (!known) return false;
    this.rows[index] = { ...known, answer, reason };
    return true;
  }

  customFunctionsBy = async (userId: string) =>
    this.rows.filter((row) => row.assignedBy === userId).flatMap((row) => row.customFunctions);

  unansweredOf = async (userId: string) =>
    this.rows.filter((row) => row.userId === userId && row.answer === 'pending');

  functionsInSeries = async () => [];
  eraseOf = async () => undefined;

  readonly forgottenUntil: Date[] = [];
  async forgetReasons(until: Date) {
    this.forgottenUntil.push(until);
  }
}

class FakeEvents implements RosterEvents {
  event = mass;

  async get(userId: string) {
    if (userId === 'stranger') throw new ApplicationError('forbidden');
    return this.event;
  }

  upcomingOf = async (_userId: string, eventIds: readonly string[]) =>
    eventIds.includes(this.event.id) ? [this.event] : [];
}

class FakeMinistries implements RosterMinistries {
  members = [
    { userId: 'ana', displayName: 'Ana' },
    { userId: 'bruno', displayName: 'Bruno' },
    { userId: 'clara', displayName: 'Clara' },
  ];

  capabilitiesOf = async (userId: string): Promise<readonly Capability[]> =>
    userId === 'ana' ? ['manage_events'] : [];

  activeMembers = async () => this.members;
}

describe('Rosters (BR59)', () => {
  let repository: InMemoryRosters;
  let events: FakeEvents;
  let ministries: FakeMinistries;
  let clock: FixedClock;
  let rosters: Rosters;

  beforeEach(() => {
    repository = new InMemoryRosters();
    events = new FakeEvents();
    ministries = new FakeMinistries();
    clock = new FixedClock(new Date('2027-01-01T12:00:00.000Z'));
    rosters = new Rosters({
      rosters: repository,
      events,
      ministries,
      transactions: new RecordingTransactions(),
      clock,
    });
  });

  it('forgets the reasons thirty days after the event', async () => {
    await rosters.forgetOldReasons();

    expect(repository.forgottenUntil).toEqual([new Date('2026-12-02T12:00:00.000Z')]);
  });

  it('is put together by who manages events, and everyone sees who is on it, by name', async () => {
    await rosters.assign('ana', 'mass', 'clara', voice);
    await rosters.assign('ana', 'mass', 'bruno', {
      functions: ['guitar', 'voice'],
      customFunctions: ['Sanfona'],
    });

    expect((await rosters.of('clara', 'mass')).entries).toEqual([
      {
        userId: 'bruno',
        displayName: 'Bruno',
        functions: ['voice', 'guitar'],
        customFunctions: ['Sanfona'],
        answer: 'pending',
        reason: null,
      },
      {
        userId: 'clara',
        displayName: 'Clara',
        ...voice,
        answer: 'pending',
        reason: null,
      },
    ]);
  });

  it('cannot be changed by who does not manage events', async () => {
    const refused = { kind: 'forbidden', code: undefined };

    expect(await refusalOf(rosters.assign('bruno', 'mass', 'bruno', voice))).toEqual(refused);
    expect(await refusalOf(rosters.remove('bruno', 'mass', 'clara'))).toEqual(refused);
    expect(await refusalOf(rosters.of('stranger', 'mass'))).toEqual(refused);
  });

  it('takes only people of the ministry, with some function', async () => {
    expect(await refusalOf(rosters.assign('ana', 'mass', 'stranger', voice))).toEqual({
      kind: 'invalid',
      code: 'not-a-member',
    });
    expect(
      await refusalOf(
        rosters.assign('ana', 'mass', 'bruno', { functions: [], customFunctions: [] }),
      ),
    ).toEqual({ kind: 'invalid', code: 'roster-function-required' });
  });

  it('counts who puts themselves on it as going', async () => {
    const { entries } = await rosters.assign('ana', 'mass', 'ana', voice);

    expect(entries[0]?.answer).toBe('going');
  });

  it('keeps the answer when the functions change', async () => {
    await rosters.assign('ana', 'mass', 'bruno', voice);
    await rosters.answer('bruno', 'mass', { answer: 'going' });

    const { entries } = await rosters.assign('ana', 'mass', 'bruno', {
      functions: ['bass'],
      customFunctions: [],
    });

    expect(entries[0]).toMatchObject({ functions: ['bass'], answer: 'going' });
  });

  it('keeps the own answer of who only changes the own functions', async () => {
    await rosters.assign('ana', 'mass', 'ana', voice);
    await rosters.answer('ana', 'mass', { answer: 'not_going', reason: 'Viagem' });

    const { entries } = await rosters.assign('ana', 'mass', 'ana', {
      functions: ['bass'],
      customFunctions: [],
    });

    expect(entries[0]).toMatchObject({ answer: 'not_going', reason: 'Viagem' });
  });

  it('shows the reason only to who manages events and to the person', async () => {
    await rosters.assign('ana', 'mass', 'bruno', voice);

    const own = await rosters.answer('bruno', 'mass', {
      answer: 'not_going',
      reason: '  Viagem  ',
    });

    const reasonSeenBy = async (userId: string) =>
      (await rosters.of(userId, 'mass')).entries[0]?.reason;
    expect(own.entries[0]).toMatchObject({ answer: 'not_going', reason: 'Viagem' });
    expect(await reasonSeenBy('ana')).toBe('Viagem');
    expect(await reasonSeenBy('clara')).toBeNull();
    expect((await rosters.of('clara', 'mass')).entries[0]?.answer).toBe('not_going');
  });

  it('forgets the reason when the person can go after all', async () => {
    await rosters.assign('ana', 'mass', 'bruno', voice);
    await rosters.answer('bruno', 'mass', { answer: 'not_going', reason: 'Viagem' });

    const { entries } = await rosters.answer('bruno', 'mass', { answer: 'going', reason: 'Oi' });

    expect(entries[0]).toMatchObject({ answer: 'going', reason: null });
  });

  it('refuses an answer from who is not on it, or after the event started', async () => {
    expect(await refusalOf(rosters.answer('bruno', 'mass', { answer: 'going' }))).toEqual({
      kind: 'not-found',
      code: 'not-on-roster',
    });
    await rosters.assign('ana', 'mass', 'bruno', voice);
    clock.instant = new Date(mass.startsAt);
    expect(await refusalOf(rosters.answer('bruno', 'mass', { answer: 'going' }))).toEqual({
      kind: 'conflict',
      code: 'event-started',
    });
  });

  it('is closed after a cancelled event', async () => {
    events.event = { ...mass, status: 'cancelled' };

    expect(await refusalOf(rosters.assign('ana', 'mass', 'bruno', voice))).toEqual({
      kind: 'conflict',
      code: 'event-cancelled',
    });
  });

  it('does not show who left the ministry', async () => {
    await rosters.assign('ana', 'mass', 'bruno', voice);
    ministries.members = ministries.members.filter(({ userId }) => userId !== 'bruno');

    expect((await rosters.of('ana', 'mass')).entries).toEqual([]);
  });

  it('suggests the functions the person created before, only to who can use them', async () => {
    await rosters.assign('ana', 'mass', 'bruno', {
      functions: [],
      customFunctions: ['Sanfona'],
    });

    expect((await rosters.of('ana', 'mass')).usedFunctions).toEqual(['Sanfona']);
    expect((await rosters.of('bruno', 'mass')).usedFunctions).toEqual([]);
  });

  it('lists what still waits for the answer of the person', async () => {
    await rosters.assign('ana', 'mass', 'bruno', voice);

    expect(await rosters.pendingOf('bruno')).toEqual([{ event: mass, ...voice }]);
    await rosters.answer('bruno', 'mass', { answer: 'going' });
    expect(await rosters.pendingOf('bruno')).toEqual([]);
  });
});
