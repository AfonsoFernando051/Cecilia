import {
  seriesIdOf,
  type Capability,
  type MinistryEvent,
  type SetlistRevision,
} from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import {
  FixedClock,
  RecordingTransactions,
  refusalOf,
  SequentialIds,
} from '../../kernel/application/fakes';
import type {
  EventLookup,
  MinistryAuthorization,
  SetlistShareRepository,
  ShareCodes,
  SharedEvents,
  SharingSources,
  StoredShare,
} from './ports';
import { SetlistShares } from './setlist-shares';

const COORDINATOR = 'ana';
const MUSICIAN = 'bia';
const NOW = new Date('2026-12-06T12:00:00.000Z');

const mass: MinistryEvent = {
  id: 'event-1',
  ministryId: 'ministry-1',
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

const revision: SetlistRevision = {
  id: 'revision-1',
  number: 3,
  items: [
    {
      itemKey: 'item-1',
      songId: 'song-1',
      songVersionId: 'version-1',
      moment: 'entrance',
      momentName: null,
      eventKey: 'G',
    },
  ],
  publishedAt: '2026-12-05T12:00:00.000Z',
  publishedBy: COORDINATOR,
};

class InMemoryShares implements SetlistShareRepository {
  readonly rows: (StoredShare & { id: string; codeHash: string; createdBy: string })[] = [];

  ofEvent(eventId: string): Promise<StoredShare[]> {
    return Promise.resolve(this.rows.filter((row) => row.eventId === eventId));
  }

  insert(row: StoredShare & { id: string; codeHash: string; createdBy: string }): Promise<void> {
    this.rows.push(row);
    return Promise.resolve();
  }

  removeAll(eventId: string): Promise<void> {
    this.rows.splice(0, this.rows.length, ...this.rows.filter((row) => row.eventId !== eventId));
    return Promise.resolve();
  }

  byCodeHash(codeHash: string): Promise<StoredShare | null> {
    return Promise.resolve(this.rows.find((row) => row.codeHash === codeHash) ?? null);
  }
}

/** O evento como está no banco; os testes o cancelam ou o mudam de ministério. */
let stored: MinistryEvent = mass;
let published: SetlistRevision | null = revision;

const events: Pick<EventLookup, 'get'> = {
  get: (userId, eventId) =>
    eventId !== stored.id
      ? Promise.reject(new ApplicationError('not-found'))
      : [COORDINATOR, MUSICIAN].includes(userId)
        ? Promise.resolve(stored)
        : Promise.reject(new ApplicationError('forbidden')),
};
const sharedEvents: SharedEvents = {
  find: (eventId) => Promise.resolve(eventId === stored.id ? stored : null),
};
const capabilitiesOf = (userId: string): Capability[] =>
  userId === COORDINATOR ? ['manage_setlists', 'publish_setlists'] : [];
const access: MinistryAuthorization = {
  capabilitiesOf: (userId) => Promise.resolve(capabilitiesOf(userId)),
  requireCapability: (userId, _ministryId, capability) =>
    capabilitiesOf(userId).includes(capability)
      ? Promise.resolve()
      : Promise.reject(new ApplicationError('forbidden')),
};
const sources: SharingSources = {
  nameOf: (ministryId) => Promise.resolve({ name: `Ministério ${ministryId}`, personal: false }),
};
let issued = 0;
const codes: ShareCodes = {
  create: () => `code-${(issued += 1)}`,
  hash: (code) => `hash(${code})`,
};

describe('SetlistShares (BR40, ADR-041)', () => {
  let shares: InMemoryShares;
  let useCase: SetlistShares;

  beforeEach(() => {
    stored = mass;
    published = revision;
    issued = 0;
    shares = new InMemoryShares();
    useCase = new SetlistShares({
      shares,
      // O repertório é da primeira data do evento (BR39).
      setlists: {
        latestRevision: (setlistId) =>
          Promise.resolve(setlistId === seriesIdOf(stored) ? published : null),
      },
      events,
      sharedEvents,
      access,
      sources,
      codes,
      transactions: new RecordingTransactions(),
      clock: new FixedClock(NOW),
      ids: new SequentialIds('share'),
    });
  });

  it('creates another link each time and keeps only the hash of its code', async () => {
    expect(await useCase.create(COORDINATOR, mass.id)).toEqual({ code: 'code-1' });
    expect(await useCase.create(COORDINATOR, mass.id)).toEqual({ code: 'code-2' });

    expect(shares.rows).toEqual([
      expect.objectContaining({ codeHash: 'hash(code-1)', createdBy: COORDINATOR }),
      expect.objectContaining({ codeHash: 'hash(code-2)', ministryId: 'ministry-1' }),
    ]);
    expect(JSON.stringify(shares.rows)).not.toContain('"code-1"');
    expect(await useCase.status(COORDINATOR, mass.id)).toEqual({
      canShare: true,
      activeLinks: 2,
      sharedSince: NOW.toISOString(),
    });
  });

  it('lets only whoever publishes create or stop links', async () => {
    expect(await refusalOf(useCase.create(MUSICIAN, mass.id))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
    expect(await refusalOf(useCase.stop(MUSICIAN, mass.id))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
    expect((await useCase.status(MUSICIAN, mass.id)).canShare).toBe(false);
    expect(await refusalOf(useCase.status('stranger', mass.id))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
  });

  it('asks for a published repertoire and refuses a cancelled event', async () => {
    published = null;
    expect(await refusalOf(useCase.create(COORDINATOR, mass.id))).toEqual({
      kind: 'conflict',
      code: 'not-published',
    });

    published = revision;
    stored = { ...mass, status: 'cancelled' };
    expect(await refusalOf(useCase.create(COORDINATOR, mass.id))).toEqual({
      kind: 'conflict',
      code: 'event-cancelled',
    });
  });

  it('opens the latest published revision for any account, with the event but not its place', async () => {
    const { code } = await useCase.create(COORDINATOR, mass.id);

    const shared = await useCase.open(code);

    expect(shared).toEqual({
      code,
      source: { name: 'Ministério ministry-1', personal: false },
      event: mass,
      revision,
    });
  });

  it('stops every link of the event', async () => {
    const first = await useCase.create(COORDINATOR, mass.id);
    const second = await useCase.create(COORDINATOR, mass.id);

    await useCase.stop(COORDINATOR, mass.id);

    for (const { code } of [first, second]) {
      expect(await refusalOf(useCase.open(code))).toEqual({
        kind: 'not-found',
        code: 'share-not-found',
      });
    }
    expect((await useCase.status(COORDINATOR, mass.id)).activeLinks).toBe(0);
  });

  it('closes the link when the event is cancelled or moves to another ministry', async () => {
    const { code } = await useCase.create(COORDINATOR, mass.id);

    stored = { ...mass, status: 'cancelled' };
    expect(await refusalOf(useCase.open(code))).toEqual({
      kind: 'not-found',
      code: 'share-not-found',
    });

    stored = { ...mass, ministryId: 'ministry-2' };
    expect(await refusalOf(useCase.open(code))).toEqual({
      kind: 'not-found',
      code: 'share-not-found',
    });
  });

  it('shares the repertoire of an event from any of its dates (BR39)', async () => {
    stored = { ...mass, id: 'event-2', startsAt: '2026-12-20T13:00:00.000Z', seriesId: mass.id };

    const { code } = await useCase.create(COORDINATOR, 'event-2');
    const opened = await useCase.open(code);

    expect(opened.event).toMatchObject({ id: 'event-2', startsAt: '2026-12-20T13:00:00.000Z' });
    expect(opened.revision).toBe(revision);
  });

  it('does not open an unknown code', async () => {
    expect(await refusalOf(useCase.open('guess'))).toEqual({
      kind: 'not-found',
      code: 'share-not-found',
    });
  });
});
