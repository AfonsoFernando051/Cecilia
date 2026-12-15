import type { Capability, MinistryEvent } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { FixedClock, RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { etagOf, Events } from './events';
import type {
  EventFields,
  EventLocation,
  EventRepository,
  Linked,
  LocationRepository,
  MinistryAuthorization,
  NewEvent,
} from './ports';

/**
 * O caso de uso roda sem banco nem HTTP: as portas são fakes em memória (ADR-018). Os
 * testes HTTP em `backend/test` continuam cobrindo SQL, travas e respostas.
 */
const MINISTRY = 'ministry-1';
const MANAGER = 'manager';

const scheduled: MinistryEvent = {
  id: 'event-1',
  ministryId: MINISTRY,
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2026-12-13T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  version: 1,
};

const changes: EventFields = {
  title: 'Missa das 11h',
  startsAt: scheduled.startsAt,
  endDate: null,
  endTime: null,
  timezone: scheduled.timezone,
  location: scheduled.location,
};

class InMemoryEvents implements EventRepository {
  readonly updates: Linked<EventFields>[] = [];
  /** Simula outra gravação entre a leitura do caso de uso e a dele. */
  changedMeanwhile: MinistryEvent | null = null;

  constructor(readonly stored: Map<string, MinistryEvent>) {}

  list(ministryId: string) {
    return Promise.resolve([...this.stored.values()].filter((e) => e.ministryId === ministryId));
  }

  find(eventId: string) {
    return Promise.resolve(this.stored.get(eventId) ?? null);
  }

  insert(event: Linked<NewEvent>) {
    const created: MinistryEvent = {
      id: `event-${this.stored.size + 1}`,
      ministryId: event.ministryId,
      type: event.type,
      title: event.title,
      startsAt: event.startsAt,
      endDate: event.endDate,
      endTime: event.endTime,
      timezone: event.timezone,
      location: event.location,
      status: 'scheduled',
      version: 1,
    };
    this.stored.set(created.id, created);
    return Promise.resolve(created);
  }

  updateScheduled(eventId: string, version: number, fields: Linked<EventFields>) {
    if (this.changedMeanwhile) this.stored.set(eventId, this.changedMeanwhile);
    const current = this.stored.get(eventId);
    if (!current || current.version !== version || current.status !== 'scheduled') {
      return Promise.resolve(null);
    }
    this.updates.push(fields);
    const { title, startsAt, endDate, endTime, timezone, location } = fields;
    const changed = { title, startsAt, endDate, endTime, timezone, location };
    const updated = { ...current, ...changed, version: version + 1 };
    this.stored.set(eventId, updated);
    return Promise.resolve(updated);
  }

  async moveScheduled(eventId: string, version: number, ministryId: string) {
    const current = await this.find(eventId);
    if (!current || current.version !== version || current.status !== 'scheduled') return null;
    const moved = { ...current, ministryId, version: version + 1 };
    this.stored.set(eventId, moved);
    return moved;
  }

  finishScheduled(eventId: string, finishedAt: Date) {
    const current = this.stored.get(eventId);
    if (!current || current.status !== 'scheduled' || current.endDate !== null) {
      return Promise.resolve(null);
    }
    const finished = {
      ...current,
      finishedAt: finishedAt.toISOString(),
      version: current.version + 1,
    };
    this.stored.set(eventId, finished);
    return Promise.resolve(finished);
  }

  cancelScheduled(eventId: string) {
    const current = this.stored.get(eventId);
    if (!current || current.status !== 'scheduled') return Promise.resolve(null);
    const cancelled = { ...current, status: 'cancelled' as const, version: current.version + 1 };
    this.stored.set(eventId, cancelled);
    return Promise.resolve(cancelled);
  }
}

class InMemoryLocations implements LocationRepository {
  private readonly byKey = new Map<string, EventLocation>();

  findOrCreate(ministryId: string, name: string) {
    const key = `${ministryId}:${name.toLowerCase()}`;
    const location = this.byKey.get(key) ?? { id: `location-${this.byKey.size + 1}`, name };
    this.byKey.set(key, location);
    return Promise.resolve(location);
  }

  search() {
    return Promise.resolve([...this.byKey.values()]);
  }
}

/** Quem gerencia tem todas as capacidades; os demais só participam. */
const access: MinistryAuthorization = {
  requireMember: () => Promise.resolve(),
  requireCapability: (userId: string, _ministryId: string, _capability: Capability) =>
    userId === MANAGER ? Promise.resolve() : Promise.reject(new ApplicationError('forbidden')),
};

describe('Events', () => {
  let events: InMemoryEvents;
  let locations: InMemoryLocations;
  let transactions: RecordingTransactions;
  let useCase: Events;
  /** Meia hora depois do início da missa. */
  const clock = new FixedClock(new Date('2026-12-13T13:30:00.000Z'));

  beforeEach(() => {
    clock.instant = new Date('2026-12-13T13:30:00.000Z');
    events = new InMemoryEvents(new Map([[scheduled.id, scheduled]]));
    locations = new InMemoryLocations();
    transactions = new RecordingTransactions();
    useCase = new Events({ events, locations, access, transactions, clock });
  });

  it('requires the version the person opened before changing an event', async () => {
    expect(await refusalOf(useCase.update(MANAGER, scheduled.id, undefined, changes))).toEqual({
      kind: 'precondition-required',
      code: 'precondition-required',
    });
  });

  it('refuses a change made from an outdated version', async () => {
    expect(await refusalOf(useCase.update(MANAGER, scheduled.id, '"0"', changes))).toEqual({
      kind: 'precondition-failed',
      code: 'stale-event',
    });
  });

  it('refuses to change a cancelled event', async () => {
    await useCase.cancel(MANAGER, scheduled.id);
    const current = await useCase.get(MANAGER, scheduled.id);

    expect(
      await refusalOf(useCase.update(MANAGER, scheduled.id, etagOf(current), changes)),
    ).toEqual({ kind: 'conflict', code: 'event-cancelled' });
  });

  it('answers with what changed meanwhile when someone else saved first', async () => {
    events.changedMeanwhile = { ...scheduled, status: 'cancelled', version: 2 };

    expect(
      await refusalOf(useCase.update(MANAGER, scheduled.id, etagOf(scheduled), changes)),
    ).toEqual({ kind: 'conflict', code: 'event-cancelled' });
  });

  it('keeps the current location link when the text did not change', async () => {
    await useCase.update(MANAGER, scheduled.id, etagOf(scheduled), changes);

    expect(events.updates).toEqual([{ ...changes, locationId: null }]);
    expect(transactions.opened).toBe(1);
  });

  it('links a new event to the ministry location with the name it already has', async () => {
    await locations.findOrCreate(MINISTRY, 'Capela São José');

    const created = await useCase.create(MANAGER, {
      ...changes,
      ministryId: MINISTRY,
      type: 'rehearsal',
      location: 'capela são josé',
    });

    expect(created.location).toBe('Capela São José');
    expect(transactions.opened).toBe(1);
  });

  it('lets only people who manage events change them', async () => {
    expect(
      await refusalOf(useCase.update('musician', scheduled.id, etagOf(scheduled), changes)),
    ).toEqual({ kind: 'forbidden', code: undefined });
  });

  it('does nothing when an event is cancelled again', async () => {
    const first = await useCase.cancel(MANAGER, scheduled.id);

    expect(await useCase.cancel(MANAGER, scheduled.id)).toEqual(first);
  });

  it('reads an event behind a share link without asking for membership (ADR-040)', async () => {
    const outsider = new Events({
      events,
      locations,
      access: { ...access, requireMember: () => Promise.reject(new ApplicationError('forbidden')) },
      transactions,
      clock,
    });

    expect(await outsider.findBehindShareLink(scheduled.id)).toEqual(scheduled);
    expect(await outsider.findBehindShareLink('unknown')).toBeNull();
    expect(await refusalOf(outsider.get('stranger', scheduled.id))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
  });

  describe('finishing', () => {
    it('records when the team finished an event that already started', async () => {
      const finished = await useCase.finish(MANAGER, scheduled.id);

      expect(finished).toMatchObject({
        finishedAt: '2026-12-13T13:30:00.000Z',
        version: scheduled.version + 1,
      });
      expect(await useCase.get(MANAGER, scheduled.id)).toEqual(finished);
    });

    it('does nothing when an event is finished again', async () => {
      const first = await useCase.finish(MANAGER, scheduled.id);
      clock.instant = new Date('2026-12-13T16:00:00.000Z');

      expect(await useCase.finish(MANAGER, scheduled.id)).toEqual(first);
    });

    it('finishes again an event that was moved to a later time', async () => {
      await useCase.finish(MANAGER, scheduled.id);
      events.stored.set(scheduled.id, {
        ...scheduled,
        startsAt: '2026-12-14T13:00:00.000Z',
        finishedAt: '2026-12-13T13:30:00.000Z',
      });
      clock.instant = new Date('2026-12-14T14:00:00.000Z');

      expect(await useCase.finish(MANAGER, scheduled.id)).toMatchObject({
        finishedAt: '2026-12-14T14:00:00.000Z',
      });
    });

    it('refuses to finish an event that has not started', async () => {
      clock.instant = new Date('2026-12-13T12:59:00.000Z');

      expect(await refusalOf(useCase.finish(MANAGER, scheduled.id))).toEqual({
        kind: 'invalid',
        code: 'event-not-started',
      });
    });

    it('refuses to finish a retreat', async () => {
      events.stored.set(scheduled.id, { ...scheduled, type: 'retreat', endDate: '2026-12-14' });

      expect(await refusalOf(useCase.finish(MANAGER, scheduled.id))).toEqual({
        kind: 'invalid',
        code: 'event-finish-not-allowed',
      });
    });

    it('refuses to finish a cancelled event', async () => {
      await useCase.cancel(MANAGER, scheduled.id);

      expect(await refusalOf(useCase.finish(MANAGER, scheduled.id))).toEqual({
        kind: 'conflict',
        code: 'event-cancelled',
      });
    });

    it('lets only people who manage events finish them', async () => {
      expect(await refusalOf(useCase.finish('musician', scheduled.id))).toEqual({
        kind: 'forbidden',
        code: undefined,
      });
    });
  });

  describe('retreat period', () => {
    const retreat: NewEvent = {
      ...changes,
      ministryId: MINISTRY,
      type: 'retreat',
      endDate: '2026-12-15',
    };
    const create = (event: NewEvent) => useCase.create(MANAGER, event);

    it('creates a retreat with its last day', async () => {
      await expect(create(retreat)).resolves.toMatchObject({ endDate: '2026-12-15' });
    });

    it.each([
      [null, 'end-date-required'],
      ['2026-12-12', 'end-before-start'],
    ])('refuses a retreat ending on %s', async (endDate, code) => {
      expect(await refusalOf(create({ ...retreat, endDate }))).toEqual({ kind: 'invalid', code });
    });

    it('creates a retreat with its end time', async () => {
      await expect(create({ ...retreat, endTime: '16:00' })).resolves.toMatchObject({
        endTime: '16:00',
      });
    });

    it('refuses a retreat of one day ending before it starts', async () => {
      // Começa às 10h em São Paulo.
      const event = { ...retreat, endDate: '2026-12-13', endTime: '09:00' };

      expect(await refusalOf(create(event))).toEqual({
        kind: 'invalid',
        code: 'end-before-start',
      });
    });

    it('refuses to give a mass an end time', async () => {
      const update = useCase.update(MANAGER, scheduled.id, etagOf(scheduled), {
        ...changes,
        endTime: '12:00',
      });

      expect(await refusalOf(update)).toEqual({ kind: 'invalid', code: 'end-time-not-allowed' });
    });

    it('refuses to give a mass an end date, even later', async () => {
      const update = useCase.update(MANAGER, scheduled.id, etagOf(scheduled), {
        ...changes,
        endDate: '2026-12-15',
      });

      expect(await refusalOf(update)).toEqual({ kind: 'invalid', code: 'end-date-not-allowed' });
      expect(events.updates).toEqual([]);
    });
  });
});

describe('event transfer', () => {
  it('requires the creator and permission in both ministries and keeps the event ID', async () => {
    const event = { ...scheduled, createdBy: MANAGER };
    const events = new InMemoryEvents(new Map([[event.id, event]]));
    const useCase = new Events({
      events,
      locations: new InMemoryLocations(),
      transactions: new RecordingTransactions(),
      clock: new FixedClock(new Date('2026-12-13T13:30:00.000Z')),
      access: {
        requireMember: async () => {},
        requireCapability: async (_userId, ministryId) => {
          if (ministryId === 'denied') throw new ApplicationError('forbidden');
        },
      },
    });
    await expect(
      useCase.transfer('another-manager', event.id, '"1"', 'target'),
    ).rejects.toMatchObject({
      kind: 'forbidden',
    });
    await expect(useCase.transfer(MANAGER, event.id, '"1"', 'denied')).rejects.toMatchObject({
      kind: 'forbidden',
    });
    await expect(useCase.transfer(MANAGER, event.id, '"2"', 'target')).rejects.toMatchObject({
      code: 'stale-event',
    });
    await expect(useCase.transfer(MANAGER, event.id, '"1"', 'target')).resolves.toEqual({
      ...event,
      ministryId: 'target',
      version: 2,
    });
  });
});
