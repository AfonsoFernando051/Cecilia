import { seriesIdOf, type Capability, type MinistryEvent, type MomentsType } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { FixedClock, RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { etagOf, Events } from './events';
import type {
  DateMove,
  EventChange,
  EventDate,
  EventFields,
  EventLocation,
  EventRepository,
  EventRosters,
  Linked,
  LocationRepository,
  MinistryAuthorization,
  NewEvent,
  RehearsalSetlists,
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
  seriesId: 'event-1',
  createdBy: MANAGER,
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

/** O evento como já está, salvo sem mudar nada. */
const unchanged: EventFields = {
  title: scheduled.title,
  startsAt: scheduled.startsAt,
  endDate: null,
  endTime: null,
  timezone: scheduled.timezone,
  location: scheduled.location,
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
  readonly updates: EventChange[] = [];
  readonly moves: DateMove[] = [];
  /** Simula outra gravação entre a leitura do caso de uso e a dele. */
  changedMeanwhile: MinistryEvent | null = null;

  constructor(readonly stored: Map<string, MinistryEvent>) {}

  list(ministryId: string) {
    return Promise.resolve([...this.stored.values()].filter((e) => e.ministryId === ministryId));
  }

  find(eventId: string) {
    return Promise.resolve(this.stored.get(eventId) ?? null);
  }

  upcoming(eventIds: readonly string[], now: Date) {
    const upcoming = eventIds.flatMap((id) => this.stored.get(id) ?? []);
    return Promise.resolve(upcoming.filter(({ startsAt }) => Date.parse(startsAt) > now.getTime()));
  }

  insert(event: Linked<NewEvent>, createdBy: string) {
    const id = `event-${this.stored.size + 1}`;
    const created: MinistryEvent = {
      id,
      ministryId: event.ministryId,
      seriesId: id,
      createdBy,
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

  updateScheduled(eventId: string, version: number, fields: EventChange) {
    if (this.changedMeanwhile) this.stored.set(eventId, this.changedMeanwhile);
    const current = this.stored.get(eventId);
    if (!current || current.version !== version || current.status !== 'scheduled') {
      return Promise.resolve(null);
    }
    this.updates.push(fields);
    const { title, startsAt, endDate, endTime, timezone, location } = fields;
    const changed = { type: fields.type, title, startsAt, endDate, endTime, timezone, location };
    const updated = { ...current, ...changed, version: version + 1 };
    this.stored.set(eventId, updated);
    return Promise.resolve(updated);
  }

  insertDate(eventId: string, date: EventDate) {
    const source = this.stored.get(eventId);
    if (!source) return Promise.reject(new Error('Missing event'));
    const id = `event-${this.stored.size + 1}`;
    const fresh = { id, status: 'scheduled' as const, finishedAt: null, version: 1 };
    const created: MinistryEvent = { ...source, ...date, ...fresh };
    this.stored.set(id, created);
    return Promise.resolve(created);
  }

  lockDates(seriesId: string) {
    return Promise.resolve([...this.stored.values()].filter((e) => seriesIdOf(e) === seriesId));
  }

  async renameOtherDates(event: MinistryEvent) {
    for (const date of await this.lockDates(seriesIdOf(event))) {
      if (date.id === event.id) continue;
      this.stored.set(date.id, { ...date, title: event.title, version: date.version + 1 });
    }
  }

  moveDates(ministryId: string, moves: readonly DateMove[]) {
    this.moves.push(...moves);
    const moved = moves.flatMap(({ eventId }) => {
      const current = this.stored.get(eventId);
      return current ? [{ ...current, ministryId, version: current.version + 1 }] : [];
    });
    for (const event of moved) this.stored.set(event.id, event);
    return Promise.resolve(moved);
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

/** Anota de quais datas a escala foi apagada. */
class FakeRosters implements EventRosters {
  readonly discarded: string[] = [];
  readonly asked: { eventIds: readonly string[]; changedBy: string }[] = [];

  discard(eventIds: readonly string[]) {
    this.discarded.push(...eventIds);
    return Promise.resolve();
  }

  askAgain(eventIds: readonly string[], changedBy: string) {
    this.asked.push({ eventIds, changedBy });
    return Promise.resolve();
  }
}

/** O repertório de um ensaio que prepara `type`; anota os que se transformaram. */
class FakeRehearsalSetlists implements RehearsalSetlists {
  readonly converted: string[] = [];
  type: MomentsType = 'mass';

  convert(setlistId: string) {
    this.converted.push(setlistId);
    return Promise.resolve(this.type);
  }
}

/** Ninguém é convidado, salvo quem o teste disser. */
const guests = {
  isGuest: (_series: unknown, userId: string) => Promise.resolve(userId === 'guest'),
};

describe('Events', () => {
  let events: InMemoryEvents;
  let locations: InMemoryLocations;
  let rosters: FakeRosters;
  let setlists: FakeRehearsalSetlists;
  let transactions: RecordingTransactions;
  let useCase: Events;
  /** Meia hora depois do início da missa. */
  const clock = new FixedClock(new Date('2026-12-13T13:30:00.000Z'));

  beforeEach(() => {
    clock.instant = new Date('2026-12-13T13:30:00.000Z');
    events = new InMemoryEvents(new Map([[scheduled.id, scheduled]]));
    locations = new InMemoryLocations();
    rosters = new FakeRosters();
    setlists = new FakeRehearsalSetlists();
    transactions = new RecordingTransactions();
    useCase = new Events({
      events,
      locations,
      rosters,
      setlists,
      guests,
      access,
      transactions,
      clock,
    });
  });

  it('finds what is still to come, only in the ministries the person is in today', async () => {
    const later = { ...scheduled, id: 'later', startsAt: '2026-12-20T13:00:00.000Z' };
    const elsewhere = { ...later, id: 'elsewhere', ministryId: 'left' };
    events = new InMemoryEvents(new Map([scheduled, later, elsewhere].map((e) => [e.id, e])));
    const requireMember = (_userId: string, ministryId: string) =>
      ministryId === 'left' ? Promise.reject(new ApplicationError('forbidden')) : Promise.resolve();
    useCase = new Events({
      events,
      locations,
      rosters,
      setlists,
      guests,
      access: { ...access, requireMember },
      transactions,
      clock,
    });

    const found = await useCase.upcomingOf(MANAGER, [scheduled.id, 'later', 'elsewhere']);

    expect(found.map(({ id }) => id)).toEqual(['later']);
  });

  it('opens for reading to a guest, who can use nothing else of it (BR62)', async () => {
    const requireMember = (userId: string) =>
      userId === MANAGER ? Promise.resolve() : Promise.reject(new ApplicationError('forbidden'));
    useCase = new Events({
      events,
      locations,
      rosters,
      setlists,
      guests,
      access: { ...access, requireMember },
      transactions,
      clock,
    });
    const forbidden = { kind: 'forbidden', code: undefined };

    expect(await useCase.open(MANAGER, scheduled.id)).toEqual({ event: scheduled, guest: false });
    expect(await useCase.open('guest', scheduled.id)).toEqual({ event: scheduled, guest: true });
    expect(await refusalOf(useCase.open('stranger', scheduled.id))).toEqual(forbidden);
    expect(await refusalOf(useCase.get('guest', scheduled.id))).toEqual(forbidden);
    expect(await refusalOf(useCase.cancel('guest', scheduled.id))).toEqual(forbidden);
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

    // Um evento avulso não tem regra a deixar.
    expect(events.updates).toEqual([
      { ...changes, type: 'mass', locationId: null, detachesFromRule: false },
    ]);
    expect(transactions.opened).toBe(1);
  });

  it('asks the roster again when the date changes, and only then (BR59)', async () => {
    const renamed = await useCase.update(MANAGER, scheduled.id, etagOf(scheduled), {
      ...changes,
      startsAt: scheduled.startsAt,
      title: 'Outro título',
    });
    expect(rosters.asked).toEqual([]);

    await useCase.update(MANAGER, scheduled.id, etagOf(renamed), {
      ...changes,
      startsAt: '2026-12-20T13:00:00.000Z',
    });

    expect(rosters.asked).toEqual([{ eventIds: [scheduled.id], changedBy: MANAGER }]);
  });

  describe('turning a rehearsal into the event it prepares (BR77)', () => {
    const rehearsal: MinistryEvent = { ...scheduled, type: 'rehearsal', version: 3 };
    const fields = { ...unchanged, title: 'Retiro de exemplo' };

    beforeEach(() => {
      clock.instant = new Date('2026-12-01T12:00:00.000Z');
      events.stored.set(rehearsal.id, rehearsal);
    });

    it('takes the type from the setlist, in one transaction', async () => {
      const mass = await useCase.convertRehearsal(MANAGER, rehearsal.id, '"3"', fields);

      expect(mass).toMatchObject({ type: 'mass', title: fields.title, version: 4 });
      expect(setlists.converted).toEqual([rehearsal.id]);
      expect(transactions.opened).toBe(1);
      expect(rosters.asked).toEqual([]);
    });

    it('asks the roster again when it becomes a retreat, which now has an end (BR59)', async () => {
      setlists.type = 'retreat';
      const end = { endDate: '2026-12-15', endTime: '12:00' };

      await useCase.convertRehearsal(MANAGER, rehearsal.id, '"3"', { ...fields, ...end });

      expect(rosters.asked).toEqual([{ eventIds: [rehearsal.id], changedBy: MANAGER }]);
    });

    it('does not touch the setlist of who cannot manage events nor of an outdated version', async () => {
      const ask = (userId: string, ifMatch?: string) =>
        refusalOf(useCase.convertRehearsal(userId, rehearsal.id, ifMatch, fields));

      expect(await ask('musician', '"3"')).toMatchObject({ kind: 'forbidden' });
      expect(await ask(MANAGER)).toMatchObject({ kind: 'precondition-required' });
      expect(await ask(MANAGER, '"2"')).toMatchObject({ code: 'stale-event' });
      events.stored.set(rehearsal.id, { ...rehearsal, status: 'cancelled' });
      expect(await ask(MANAGER, '"3"')).toMatchObject({ code: 'event-cancelled' });
      expect(setlists.converted).toEqual([]);
    });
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

  it('reads an event behind a share link without asking for membership (ADR-041)', async () => {
    const outsider = new Events({
      events,
      locations,
      rosters,
      setlists,
      guests,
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

describe('the same event on several dates (BR39)', () => {
  const clock = new FixedClock(new Date('2026-12-13T13:30:00.000Z'));
  const massFields: NewEvent = {
    ...changes,
    ministryId: MINISTRY,
    type: 'mass',
    title: 'Missa do 4º Domingo',
    startsAt: '2026-12-19T22:00:00.000Z',
  };
  const sunday: EventDate = { startsAt: '2026-12-20T13:00:00.000Z', endDate: null, endTime: null };
  let events: InMemoryEvents;
  let locations: InMemoryLocations;
  let rosters: FakeRosters;
  let transactions: RecordingTransactions;
  let useCase: Events;

  beforeEach(() => {
    clock.instant = new Date('2026-12-13T13:30:00.000Z');
    events = new InMemoryEvents(new Map());
    locations = new InMemoryLocations();
    rosters = new FakeRosters();
    transactions = new RecordingTransactions();
    useCase = new Events({
      events,
      locations,
      rosters,
      setlists: new FakeRehearsalSetlists(),
      guests,
      access,
      transactions,
      clock,
    });
  });

  /** Sábado à noite e domingo de manhã. */
  const weekend = async () => {
    const saturday = await useCase.create(MANAGER, massFields, [sunday]);
    const dates = await useCase.list(MANAGER, MINISTRY);
    const other = dates.find(({ id }) => id !== saturday.id);
    if (!other) throw new Error('Missing date');
    return { saturday, sunday: other };
  };

  describe('creating', () => {
    it('creates every date at once and answers with the first', async () => {
      const first = await useCase.create(MANAGER, massFields, [sunday]);

      expect(first.startsAt).toBe(massFields.startsAt);
      const dates = await useCase.list(MANAGER, MINISTRY);
      expect(dates.map(({ startsAt }) => startsAt)).toEqual([massFields.startsAt, sunday.startsAt]);
      expect(dates.map(seriesIdOf)).toEqual([first.id, first.id]);
      expect(dates.map(({ title, location }) => [title, location])).toEqual([
        ['Missa do 4º Domingo', 'Matriz'],
        ['Missa do 4º Domingo', 'Matriz'],
      ]);
      expect(transactions).toMatchObject({ opened: 1, committed: 1 });
    });

    it.each([
      ['the same date twice', massFields, [sunday, sunday], 'duplicate-event-date'],
      ['a mass with an end', massFields, [{ ...sunday, endTime: '12:00' }], 'end-time-not-allowed'],
      [
        'a retreat date without its end',
        { ...massFields, type: 'retreat' as const, endDate: '2026-12-20' },
        [sunday],
        'end-date-required',
      ],
    ])('creates nothing with %s', async (_, event, otherDates, code) => {
      expect(await refusalOf(useCase.create(MANAGER, event, otherDates))).toEqual({
        kind: 'invalid',
        code,
      });
      expect(events.stored.size).toBe(0);
    });
  });

  describe('adding a date later', () => {
    const july: EventDate = { startsAt: '2027-07-09T22:00:00.000Z', endDate: null, endTime: null };

    it('repeats the event, keeping who created it, even after the first date is over', async () => {
      const first = await useCase.create(MANAGER, massFields);
      clock.instant = new Date('2027-01-10T12:00:00.000Z');
      await useCase.finish(MANAGER, first.id);

      const added = await useCase.addDate(MANAGER, first.id, july);

      expect(added).toMatchObject({
        ...july,
        seriesId: first.id,
        createdBy: MANAGER,
        title: first.title,
        type: first.type,
        location: first.location,
        status: 'scheduled',
        finishedAt: null,
        version: 1,
      });
    });

    it('joins the same event from any of its dates', async () => {
      const { saturday, sunday: other } = await weekend();

      expect(seriesIdOf(await useCase.addDate(MANAGER, other.id, july))).toBe(saturday.id);
    });

    it('refuses a date the event already has, unless it was cancelled', async () => {
      const { saturday, sunday: other } = await weekend();

      expect(await refusalOf(useCase.addDate(MANAGER, saturday.id, sunday))).toEqual({
        kind: 'invalid',
        code: 'duplicate-event-date',
      });

      await useCase.cancel(MANAGER, other.id);
      await expect(useCase.addDate(MANAGER, saturday.id, sunday)).resolves.toMatchObject(sunday);
    });

    it('requires the end of each date of a retreat', async () => {
      const retreat = { ...massFields, type: 'retreat' as const, endDate: '2026-12-20' };
      const { id } = await useCase.create(MANAGER, retreat);

      expect(await refusalOf(useCase.addDate(MANAGER, id, july))).toEqual({
        kind: 'invalid',
        code: 'end-date-required',
      });
      await expect(
        useCase.addDate(MANAGER, id, { ...july, endDate: '2027-07-11', endTime: '16:00' }),
      ).resolves.toMatchObject({ endDate: '2027-07-11', endTime: '16:00' });
    });

    it('refuses to repeat from a cancelled date', async () => {
      const { saturday } = await weekend();
      await useCase.cancel(MANAGER, saturday.id);

      expect(await refusalOf(useCase.addDate(MANAGER, saturday.id, july))).toEqual({
        kind: 'conflict',
        code: 'event-cancelled',
      });
    });

    it('lets only people who manage events add dates', async () => {
      const { saturday } = await weekend();

      expect(await refusalOf(useCase.addDate('musician', saturday.id, july))).toEqual({
        kind: 'forbidden',
        code: undefined,
      });
    });
  });

  describe('changing one of the dates', () => {
    it('renames the whole event, even a cancelled date, and advances every version', async () => {
      const { saturday, sunday: other } = await weekend();
      await useCase.cancel(MANAGER, other.id);

      await useCase.update(MANAGER, saturday.id, etagOf(saturday), {
        ...massFields,
        title: 'Missa da Vigília',
      });

      expect(await useCase.get(MANAGER, other.id)).toEqual({
        ...other,
        title: 'Missa da Vigília',
        status: 'cancelled',
        version: other.version + 2,
      });
    });

    it('keeps time and place to the date that changed', async () => {
      const { saturday, sunday: other } = await weekend();

      await useCase.update(MANAGER, saturday.id, etagOf(saturday), {
        ...massFields,
        startsAt: '2026-12-19T21:00:00.000Z',
        location: 'Capela',
      });

      expect(await useCase.get(MANAGER, other.id)).toEqual(other);
    });

    it('refuses to move a date onto another, unless the other was cancelled', async () => {
      const { saturday, sunday: other } = await weekend();
      const onto = { ...massFields, startsAt: sunday.startsAt };

      expect(await refusalOf(useCase.update(MANAGER, saturday.id, etagOf(saturday), onto))).toEqual(
        { kind: 'invalid', code: 'duplicate-event-date' },
      );
      expect(await useCase.get(MANAGER, saturday.id)).toEqual(saturday);

      await useCase.cancel(MANAGER, other.id);
      await expect(
        useCase.update(MANAGER, saturday.id, etagOf(saturday), onto),
      ).resolves.toMatchObject({ startsAt: sunday.startsAt });
    });

    it('cancels and finishes only that date', async () => {
      const { saturday, sunday: other } = await weekend();
      clock.instant = new Date('2026-12-20T14:00:00.000Z');

      await useCase.cancel(MANAGER, saturday.id);
      expect(await useCase.get(MANAGER, other.id)).toEqual(other);

      await useCase.finish(MANAGER, other.id);
      expect((await useCase.get(MANAGER, saturday.id)).finishedAt).toBeUndefined();
    });
  });

  describe('an occurrence of a recurrence', () => {
    const occurrence: MinistryEvent = {
      ...scheduled,
      id: 'occurrence-1',
      seriesId: 'occurrence-1',
      recurrenceId: 'recurrence-1',
    };
    const july: EventDate = { startsAt: '2027-07-09T22:00:00.000Z', endDate: null, endTime: null };

    beforeEach(() => {
      events.stored.set(occurrence.id, occurrence);
    });

    it('gets no other dates, because each occurrence has its own setlist (BR43)', async () => {
      expect(await refusalOf(useCase.addDate(MANAGER, occurrence.id, july))).toEqual({
        kind: 'conflict',
        code: 'recurring-event',
      });
    });

    it('does not move to another ministry while it belongs to the recurrence (BR43)', async () => {
      expect(
        await refusalOf(useCase.transfer(MANAGER, occurrence.id, etagOf(occurrence), 'target')),
      ).toEqual({ kind: 'conflict', code: 'recurring-event' });
    });

    it('is changed on its own, like any other event', async () => {
      await expect(
        useCase.update(MANAGER, occurrence.id, etagOf(occurrence), changes),
      ).resolves.toMatchObject({ id: occurrence.id, title: changes.title });
    });

    it.each([
      ['title', { title: 'Missa com o bispo' }],
      ['time', { startsAt: '2026-12-13T14:00:00.000Z' }],
      ['time zone', { timezone: 'America/Manaus' }],
      ['place', { location: 'Capela' }],
    ])('leaves the changes of the recurrence when its %s changes (BR43)', async (_, change) => {
      await useCase.update(MANAGER, occurrence.id, etagOf(occurrence), {
        ...unchanged,
        ...change,
      });

      expect(events.updates.at(-1)?.detachesFromRule).toBe(true);
    });

    it('goes on following the recurrence when saved without changes (BR43)', async () => {
      await useCase.update(MANAGER, occurrence.id, etagOf(occurrence), unchanged);

      expect(events.updates.at(-1)?.detachesFromRule).toBe(false);
    });
  });

  it('transfers every date together, each with its own place', async () => {
    const { saturday, sunday: other } = await weekend();
    await useCase.update(MANAGER, other.id, etagOf(other), {
      ...massFields,
      ...sunday,
      location: 'Capela',
    });
    await useCase.cancel(MANAGER, other.id);

    const moved = await useCase.transfer(MANAGER, saturday.id, etagOf(saturday), 'target');

    expect(moved).toMatchObject({ id: saturday.id, ministryId: 'target', version: 2 });
    expect(await useCase.list(MANAGER, MINISTRY)).toEqual([]);
    expect(await useCase.get(MANAGER, other.id)).toMatchObject({
      ministryId: 'target',
      status: 'cancelled',
    });
    const places = await locations.search();
    expect(
      events.moves.map(({ locationId }) => places.find((p) => p.id === locationId)?.name),
    ).toEqual(['Matriz', 'Capela']);
    // A escala é do ministério de origem, e o motivo de quem não vai também (BR59).
    expect(rosters.discarded).toEqual([saturday.id, other.id]);
  });
});

describe('event transfer', () => {
  it('requires the creator and permission in both ministries and keeps the event ID', async () => {
    const event = { ...scheduled, createdBy: MANAGER };
    const events = new InMemoryEvents(new Map([[event.id, event]]));
    const rosters = new FakeRosters();
    const useCase = new Events({
      events,
      locations: new InMemoryLocations(),
      rosters,
      setlists: new FakeRehearsalSetlists(),
      guests,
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
    expect(rosters.discarded).toEqual([]);
    await expect(useCase.transfer(MANAGER, event.id, '"1"', 'target')).resolves.toEqual({
      ...event,
      ministryId: 'target',
      version: 2,
    });
  });
});
