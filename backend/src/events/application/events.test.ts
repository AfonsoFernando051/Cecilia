import type { Capability, MinistryEvent } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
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
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  version: 1,
};

const changes: EventFields = {
  title: 'Missa das 11h',
  startsAt: scheduled.startsAt,
  timezone: scheduled.timezone,
  location: scheduled.location,
};

class InMemoryEvents implements EventRepository {
  readonly updates: Linked<EventFields>[] = [];
  /** Simula outra gravação entre a leitura do caso de uso e a dele. */
  changedMeanwhile: MinistryEvent | null = null;

  constructor(private readonly stored: Map<string, MinistryEvent>) {}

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
    const { title, startsAt, timezone, location } = fields;
    const updated = { ...current, title, startsAt, timezone, location, version: version + 1 };
    this.stored.set(eventId, updated);
    return Promise.resolve(updated);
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

class RecordingTransactions implements Transactions {
  opened = 0;

  run<Result>(work: () => Promise<Result>): Promise<Result> {
    this.opened += 1;
    return work();
  }
}

const refusalOf = async (attempt: Promise<unknown>) => {
  const error: unknown = await attempt.then(
    () => null,
    (reason: unknown) => reason,
  );
  return error instanceof ApplicationError ? { kind: error.kind, code: error.code } : error;
};

describe('Events', () => {
  let events: InMemoryEvents;
  let locations: InMemoryLocations;
  let transactions: RecordingTransactions;
  let useCase: Events;

  beforeEach(() => {
    events = new InMemoryEvents(new Map([[scheduled.id, scheduled]]));
    locations = new InMemoryLocations();
    transactions = new RecordingTransactions();
    useCase = new Events({ events, locations, access, transactions });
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
});
