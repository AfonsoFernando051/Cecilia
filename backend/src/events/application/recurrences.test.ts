import type {
  Capability,
  EventRecurrence,
  MinistryEvent,
  Occurrence,
  RecurrenceRule,
} from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { FixedClock, RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import type {
  EventLocation,
  LocationRepository,
  MinistryAuthorization,
  NewRecurrence,
  OccurrenceFields,
  OccurrenceRepository,
  OccurrenceRosters,
  OccurrenceSetlists,
  RecurrenceRepository,
  StoredOccurrence,
} from './ports';
import { EventRecurrences, recurrenceEtag, type RecurrenceInput } from './recurrences';

/**
 * O caso de uso roda sem banco: as portas são fakes em memória (ADR-018). SQL, travas e respostas
 * HTTP ficam em `backend/test/event-recurrences.integration.test.ts`.
 */
const MINISTRY = 'ministry-1';
const MANAGER = 'manager';
const MUSICIAN = 'musician';
const FRIDAY = 5;
const SATURDAY = 6;

/** Sexta-feira, 1º de janeiro de 2027, 9h em São Paulo. */
const NOW = new Date('2027-01-01T12:00:00.000Z');

const fridays: RecurrenceRule = {
  startsOn: '2027-01-01',
  pattern: { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
  end: { kind: 'never' },
};

const input: RecurrenceInput = {
  ministryId: MINISTRY,
  type: 'mass',
  title: 'Missa de sexta',
  location: 'Matriz',
  timezone: 'America/Sao_Paulo',
  startTime: '17:00',
  rule: fridays,
};

interface Row {
  event: MinistryEvent;
  recurrenceId: string | null;
  date: string | null;
  detached: boolean;
}

class InMemoryRecurrences implements RecurrenceRepository {
  readonly stored = new Map<string, EventRecurrence>();
  /** Até onde cada regra gerou e se já não tem ocorrências por vir. */
  readonly progress = new Map<string, { through: string; complete: boolean }>();
  /** A ordem das travas e contagens, para conferir o limite sob concorrência. */
  readonly calls: string[] = [];

  lockMinistry(ministryId: string) {
    this.calls.push(`lock:${ministryId}`);
    return Promise.resolve();
  }

  listActive(ministryId: string) {
    return Promise.resolve(
      [...this.stored.values()].filter(
        (r) =>
          r.ministryId === ministryId && r.endedAt === null && !this.progress.get(r.id)?.complete,
      ),
    );
  }

  async countActive(ministryId: string) {
    this.calls.push(`count:${ministryId}`);
    return (await this.listActive(ministryId)).length;
  }

  find(recurrenceId: string) {
    return Promise.resolve(this.stored.get(recurrenceId) ?? null);
  }

  insert(recurrence: NewRecurrence) {
    const id = `recurrence-${this.stored.size + 1}`;
    const created: EventRecurrence = {
      id,
      ministryId: recurrence.ministryId,
      type: recurrence.type,
      title: recurrence.title,
      location: recurrence.location,
      timezone: recurrence.timezone,
      startTime: recurrence.startTime,
      rule: recurrence.rule,
      endedAt: null,
      version: 1,
    };
    this.stored.set(id, created);
    return Promise.resolve(created);
  }

  end(recurrenceId: string, rule: RecurrenceRule, endedAt: Date) {
    const current = this.stored.get(recurrenceId);
    if (!current) return Promise.reject(new Error('Missing recurrence'));
    const ended = {
      ...current,
      rule,
      endedAt: endedAt.toISOString(),
      version: current.version + 1,
    };
    this.stored.set(recurrenceId, ended);
    return Promise.resolve(ended);
  }

  dueForGeneration() {
    return Promise.resolve(
      [...this.stored.values()]
        .filter((r) => r.endedAt === null && !this.progress.get(r.id)?.complete)
        .map((r) => r.id),
    );
  }

  markGenerated(recurrenceId: string, through: string, complete: boolean) {
    this.progress.set(recurrenceId, { through, complete });
    return Promise.resolve();
  }
}

class InMemoryOccurrences implements OccurrenceRepository {
  readonly rows = new Map<string, Row>();
  /** As regras cuja gravação falha, como um defeito no banco. */
  readonly failing = new Set<string>();
  private created = 0;

  constructor(private readonly recurrences: InMemoryRecurrences) {}

  insertMissing(recurrenceId: string, occurrences: readonly Occurrence[]) {
    const recurrence = this.recurrences.stored.get(recurrenceId);
    if (!recurrence) return Promise.reject(new Error('Missing recurrence'));
    if (this.failing.has(recurrenceId)) return Promise.reject(new TypeError('Broken row'));
    const taken = new Set(this.of(recurrenceId).map((row) => row.date));
    const inserted = occurrences
      .filter(({ date }) => !taken.has(date))
      .map(({ date, startsAt }) => {
        this.created += 1;
        const event: MinistryEvent = {
          id: `event-${this.created}`,
          ministryId: recurrence.ministryId,
          seriesId: `event-${this.created}`,
          recurrenceId,
          type: recurrence.type,
          title: recurrence.title,
          startsAt,
          endDate: null,
          endTime: null,
          timezone: recurrence.timezone,
          location: recurrence.location,
          status: 'scheduled',
          version: 1,
        };
        this.rows.set(event.id, { event, recurrenceId, date, detached: false });
        return event;
      });
    return Promise.resolve(inserted);
  }

  lockFrom(recurrenceId: string, fromDate: string): Promise<StoredOccurrence[]> {
    return Promise.resolve(
      this.of(recurrenceId)
        .filter((row) => (row.date ?? '') >= fromDate)
        .map((row) => ({ event: row.event, date: row.date ?? '', detached: row.detached })),
    );
  }

  reattach(eventId: string, recurrenceId: string, fields?: OccurrenceFields) {
    const row = this.require(eventId);
    const shown = fields
      ? {
          title: fields.title,
          startsAt: fields.startsAt,
          timezone: fields.timezone,
          location: fields.location,
        }
      : {};
    const event = { ...row.event, ...shown, recurrenceId, version: row.event.version + 1 };
    this.rows.set(eventId, { ...row, event, recurrenceId });
    return Promise.resolve();
  }

  release(eventIds: readonly string[]) {
    for (const id of eventIds) {
      const row = this.require(id);
      const event = { ...row.event, recurrenceId: null, version: row.event.version + 1 };
      this.rows.set(id, { event, recurrenceId: null, date: null, detached: false });
    }
    return Promise.resolve();
  }

  remove(eventIds: readonly string[]) {
    for (const id of eventIds) this.rows.delete(id);
    return Promise.resolve();
  }

  /** As ocorrências da regra em ordem de data. */
  of(recurrenceId: string): Row[] {
    return [...this.rows.values()]
      .filter((row) => row.recurrenceId === recurrenceId)
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  }

  dates(recurrenceId: string) {
    return this.of(recurrenceId).map((row) => row.date);
  }

  /** Simula uma edição de "Só esta data" ou um cancelamento. */
  change(eventId: string, change: Partial<MinistryEvent>, detached: boolean) {
    const row = this.require(eventId);
    this.rows.set(eventId, { ...row, event: { ...row.event, ...change }, detached });
  }

  private require(eventId: string): Row {
    const row = this.rows.get(eventId);
    if (!row) throw new Error(`Missing occurrence ${eventId}`);
    return row;
  }
}

class FakeSetlists implements OccurrenceSetlists {
  readonly withContent = new Set<string>();
  readonly discarded: string[] = [];

  withSetlist(eventIds: readonly string[]) {
    return Promise.resolve(new Set(eventIds.filter((id) => this.withContent.has(id))));
  }

  discardEmpty(eventIds: readonly string[]) {
    this.discarded.push(...eventIds.filter((id) => !this.withContent.has(id)));
    return Promise.resolve();
  }
}

class FakeRosters implements OccurrenceRosters {
  readonly withPeople = new Set<string>();
  readonly asked: { eventIds: readonly string[]; changedBy: string }[] = [];

  askAgain(eventIds: readonly string[], changedBy: string) {
    this.asked.push({ eventIds, changedBy });
    return Promise.resolve();
  }

  withRoster(eventIds: readonly string[]) {
    return Promise.resolve(new Set(eventIds.filter((id) => this.withPeople.has(id))));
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

/** Quem gerencia tem todas as capacidades; o músico só participa. */
const access: MinistryAuthorization = {
  requireMember: (userId: string) =>
    [MANAGER, MUSICIAN].includes(userId)
      ? Promise.resolve()
      : Promise.reject(new ApplicationError('forbidden')),
  requireCapability: (userId: string, _ministryId: string, _capability: Capability) =>
    userId === MANAGER ? Promise.resolve() : Promise.reject(new ApplicationError('forbidden')),
};

describe('EventRecurrences', () => {
  let recurrences: InMemoryRecurrences;
  let occurrences: InMemoryOccurrences;
  let setlists: FakeSetlists;
  let rosters: FakeRosters;
  /** Ocorrências com alguém convidado a tocar (BR62). */
  let visited: Set<string>;
  let transactions: RecordingTransactions;
  let clock: FixedClock;
  let useCase: EventRecurrences;

  beforeEach(() => {
    recurrences = new InMemoryRecurrences();
    occurrences = new InMemoryOccurrences(recurrences);
    setlists = new FakeSetlists();
    rosters = new FakeRosters();
    visited = new Set();
    transactions = new RecordingTransactions();
    clock = new FixedClock(NOW);
    useCase = new EventRecurrences({
      recurrences,
      occurrences,
      setlists,
      rosters,
      guests: {
        withGuests: (ids) => Promise.resolve(new Set(ids.filter((id) => visited.has(id)))),
      },
      locations: new InMemoryLocations(),
      access,
      transactions,
      clock,
    });
  });

  /** A ocorrência da regra na data dada. */
  function occurrenceOn(recurrenceId: string, date: string): Row {
    const row = occurrences.of(recurrenceId).find((each) => each.date === date);
    if (!row) throw new Error(`No occurrence on ${date}`);
    return row;
  }

  describe('create', () => {
    it('creates the occurrences of the next 90 days and answers with the first', async () => {
      const { recurrence, first } = await useCase.create(MANAGER, input);

      expect(first).toMatchObject({
        recurrenceId: recurrence.id,
        title: 'Missa de sexta',
        startsAt: '2027-01-01T20:00:00.000Z',
      });
      expect(occurrences.dates(recurrence.id)).toHaveLength(13);
      expect(occurrences.dates(recurrence.id).at(-1)).toBe('2027-03-26');
    });

    it('links the recurrence to the ministry location', async () => {
      const { recurrence } = await useCase.create(MANAGER, { ...input, location: 'Matriz' });

      expect(recurrence.location).toBe('Matriz');
    });

    it('refuses someone who cannot manage the events of the ministry', async () => {
      expect(await refusalOf(useCase.create(MUSICIAN, input))).toEqual({
        kind: 'forbidden',
        code: undefined,
      });
    });

    it('refuses to repeat a retreat', async () => {
      expect(await refusalOf(useCase.create(MANAGER, { ...input, type: 'retreat' }))).toEqual({
        kind: 'invalid',
        code: 'event-type-not-recurring',
      });
    });

    it('refuses an invalid rule', async () => {
      const rule = { ...fridays, pattern: { ...fridays.pattern, interval: 0 } };

      expect(await refusalOf(useCase.create(MANAGER, { ...input, rule }))).toEqual({
        kind: 'invalid',
        code: 'invalid-recurrence',
      });
    });

    it('refuses a rule whose occurrences have all started, undoing the transaction', async () => {
      const rule = { ...fridays, end: { kind: 'until', until: '2026-12-31' } } as const;

      expect(
        await refusalOf(
          useCase.create(MANAGER, { ...input, rule: { ...rule, startsOn: '2026-12-01' } }),
        ),
      ).toEqual({ kind: 'invalid', code: 'recurrence-without-occurrences' });
      // A transação desfaz a regra no banco; aqui basta saber que ela terminou assim.
      expect(transactions.rolledBack).toBe(1);
    });

    it('locks the ministry before counting, so creations at the same time cannot pass the limit', async () => {
      await useCase.create(MANAGER, input);

      expect(recurrences.calls).toEqual([`lock:${MINISTRY}`, `count:${MINISTRY}`]);
    });

    it('refuses more than 30 active recurrences in a ministry', async () => {
      for (let index = 0; index < 30; index += 1) await useCase.create(MANAGER, input);

      expect(await refusalOf(useCase.create(MANAGER, input))).toEqual({
        kind: 'conflict',
        code: 'too-many-recurrences',
      });
    });
  });

  describe('list and get', () => {
    it('shows the active recurrences to every member', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);

      expect(await useCase.list(MUSICIAN, MINISTRY)).toEqual([recurrence]);
      expect(await useCase.get(MUSICIAN, recurrence.id)).toEqual(recurrence);
    });

    it('answers not found for a recurrence that does not exist', async () => {
      expect(await refusalOf(useCase.get(MANAGER, 'missing'))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
    });
  });

  describe('change from a date on', () => {
    const later = {
      fromDate: '2027-01-15',
      title: 'Missa de sexta à noite',
      location: 'Matriz',
      timezone: 'America/Sao_Paulo',
      startTime: '19:00',
      pattern: fridays.pattern,
      end: fridays.end,
    };

    it('requires the version the person opened', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);

      expect(await refusalOf(useCase.change(MANAGER, recurrence.id, undefined, later))).toEqual({
        kind: 'precondition-required',
        code: 'precondition-required',
      });
      expect(await refusalOf(useCase.change(MANAGER, recurrence.id, '"0"', later))).toEqual({
        kind: 'precondition-failed',
        code: 'stale-recurrence',
      });
    });

    it('refuses to change the past', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const yesterday = { ...later, fromDate: '2026-12-31' };

      expect(
        await refusalOf(
          useCase.change(MANAGER, recurrence.id, recurrenceEtag(recurrence), yesterday),
        ),
      ).toEqual({ kind: 'invalid', code: 'recurrence-change-in-past' });
    });

    it('refuses someone who cannot manage events', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);

      expect(
        await refusalOf(useCase.change(MUSICIAN, recurrence.id, recurrenceEtag(recurrence), later)),
      ).toEqual({ kind: 'forbidden', code: undefined });
    });

    it('moves the following occurrences to the new rule, with the same ids and the new fields', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const before = occurrenceOn(recurrence.id, '2027-01-08').event;
      const following = occurrenceOn(recurrence.id, '2027-01-15').event;

      const result = await useCase.change(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        later,
      );

      expect(result.released).toBe(0);
      expect(occurrenceOn(recurrence.id, '2027-01-08').event).toEqual(before);
      const moved = occurrenceOn(result.recurrence.id, '2027-01-15').event;
      expect(moved).toMatchObject({
        id: following.id,
        title: 'Missa de sexta à noite',
        startsAt: '2027-01-15T22:00:00.000Z',
      });
      expect(occurrences.dates(recurrence.id).at(-1)).toBe('2027-01-08');
    });

    it('asks the roster again on the dates whose time changed, in order (BR59)', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const moved = occurrences
        .of(recurrence.id)
        .filter(({ date }) => date !== null && date >= later.fromDate)
        .map(({ event }) => event.id);

      const { recurrence: evening } = await useCase.change(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        later,
      );
      expect(rosters.asked).toEqual([{ eventIds: moved, changedBy: MANAGER }]);

      // Só o título muda: ninguém precisa responder de novo.
      await useCase.change(MANAGER, evening.id, recurrenceEtag(evening), {
        ...later,
        title: 'Outro título',
      });
      expect(rosters.asked).toHaveLength(1);
    });

    it('ends the old rule on the day before', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);

      await useCase.change(MANAGER, recurrence.id, recurrenceEtag(recurrence), later);

      expect(recurrences.stored.get(recurrence.id)).toMatchObject({
        endedAt: NOW.toISOString(),
        rule: { ...fridays, end: { kind: 'until', until: '2027-01-14' } },
      });
    });

    it('refuses to change a recurrence that someone ended', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const ended = (
        await useCase.end(MANAGER, recurrence.id, recurrenceEtag(recurrence), '2027-01-15')
      ).recurrence;

      expect(
        await refusalOf(useCase.change(MANAGER, recurrence.id, recurrenceEtag(ended), later)),
      ).toEqual({ kind: 'conflict', code: 'recurrence-ended' });
    });

    it('removes the empty occurrences that leave the rule and keeps the ones with a setlist', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const prepared = occurrenceOn(recurrence.id, '2027-01-22').event;
      const empty = occurrenceOn(recurrence.id, '2027-01-29').event;
      setlists.withContent.add(prepared.id);
      const saturdays = {
        ...later,
        pattern: { ...fridays.pattern, weekdays: [SATURDAY] },
      } as const;

      const result = await useCase.change(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        saturdays,
      );

      expect(result.released).toBe(1);
      expect(occurrences.rows.get(prepared.id)).toMatchObject({ recurrenceId: null });
      expect(occurrences.dates(result.recurrence.id).slice(0, 2)).toEqual([
        '2027-01-16',
        '2027-01-23',
      ]);
      expect(occurrences.rows.has(empty.id)).toBe(false);
      expect(setlists.discarded).toContain(empty.id);
    });

    it('keeps an occurrence edited on its own as it is', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const edited = occurrenceOn(recurrence.id, '2027-01-22').event;
      occurrences.change(edited.id, { title: 'Missa com o bispo' }, true);

      const result = await useCase.change(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        later,
      );

      expect(occurrenceOn(result.recurrence.id, '2027-01-22').event).toMatchObject({
        id: edited.id,
        title: 'Missa com o bispo',
        startsAt: edited.startsAt,
      });
    });

    it('releases an occurrence edited on its own that leaves the rule', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const edited = occurrenceOn(recurrence.id, '2027-01-22').event;
      occurrences.change(edited.id, { title: 'Missa com o bispo' }, true);
      const saturdays = {
        ...later,
        pattern: { ...fridays.pattern, weekdays: [SATURDAY] },
      } as const;

      const result = await useCase.change(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        saturdays,
      );

      expect(result.released).toBe(1);
      expect(occurrences.rows.get(edited.id)).toMatchObject({ recurrenceId: null });
    });

    it('keeps a cancelled occurrence cancelled', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const cancelled = occurrenceOn(recurrence.id, '2027-01-22').event;
      occurrences.change(cancelled.id, { status: 'cancelled' }, false);

      const result = await useCase.change(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        later,
      );

      expect(occurrenceOn(result.recurrence.id, '2027-01-22').event).toMatchObject({
        status: 'cancelled',
        startsAt: cancelled.startsAt,
      });
    });

    it('keeps one event on the day of an occurrence that has already started, as it was', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const today = occurrenceOn(recurrence.id, '2027-01-01').event;
      // 18h: a missa das 17h já começou, e a regra nova é às 19h do mesmo dia.
      clock.instant = new Date('2027-01-01T21:00:00.000Z');

      const result = await useCase.change(MANAGER, recurrence.id, recurrenceEtag(recurrence), {
        ...later,
        fromDate: '2027-01-01',
      });

      const onTheDay = [...occurrences.rows.values()].filter(({ date }) => date === '2027-01-01');
      expect(onTheDay.map(({ event }) => event.id)).toEqual([today.id]);
      expect(onTheDay[0]?.event).toMatchObject({
        title: today.title,
        startsAt: today.startsAt,
        recurrenceId: result.recurrence.id,
      });
    });

    it('keeps the occurrences that were still to come in a rule with a number of times', async () => {
      const tenTimes = { ...fridays, end: { kind: 'count', count: 10 } } as const;
      const { recurrence } = await useCase.create(MANAGER, { ...input, rule: tenTimes });

      const result = await useCase.change(MANAGER, recurrence.id, recurrenceEtag(recurrence), {
        ...later,
        end: { kind: 'count', count: 8 },
      });

      expect(occurrences.dates(result.recurrence.id)).toHaveLength(8);
      expect(occurrences.dates(result.recurrence.id).at(-1)).toBe('2027-03-05');
    });
  });

  describe('end from a date on', () => {
    it('keeps an occurrence with someone on the roster (BR43, BR59)', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const scheduled = occurrenceOn(recurrence.id, '2027-01-29').event;
      rosters.withPeople.add(scheduled.id);

      const result = await useCase.end(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        '2027-01-15',
      );

      expect(result.released).toBe(1);
      expect(occurrences.rows.get(scheduled.id)).toMatchObject({ recurrenceId: null });
    });

    it('keeps an occurrence someone was invited to play in (BR43, BR62)', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const invited = occurrenceOn(recurrence.id, '2027-01-29').event;
      visited.add(invited.id);

      await useCase.end(MANAGER, recurrence.id, recurrenceEtag(recurrence), '2027-01-15');

      expect(occurrences.rows.get(invited.id)).toMatchObject({ recurrenceId: null });
    });

    it('removes the empty occurrences, keeps the prepared ones and ends the rule', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      const prepared = occurrenceOn(recurrence.id, '2027-01-29').event;
      const empty = occurrenceOn(recurrence.id, '2027-01-22').event;
      setlists.withContent.add(prepared.id);

      const result = await useCase.end(
        MANAGER,
        recurrence.id,
        recurrenceEtag(recurrence),
        '2027-01-15',
      );

      expect(result.released).toBe(1);
      expect(result.recurrence.endedAt).toBe(NOW.toISOString());
      expect(occurrences.dates(recurrence.id)).toEqual(['2027-01-01', '2027-01-08']);
      expect(occurrences.rows.get(prepared.id)).toMatchObject({ recurrenceId: null });
      expect(occurrences.rows.has(empty.id)).toBe(false);
      expect(setlists.discarded).toContain(empty.id);
      expect(await useCase.list(MANAGER, MINISTRY)).toEqual([]);
    });
  });

  describe('generateDue', () => {
    it('records the horizon, and not the last friday, as how far the rule went', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);

      expect(recurrences.progress.get(recurrence.id)?.through).toBe('2027-04-01');
    });

    it('records the next occurrence when it is beyond the horizon', async () => {
      const yearly = { ...fridays, pattern: { frequency: 'yearly', interval: 1 } } as const;
      const { recurrence } = await useCase.create(MANAGER, { ...input, rule: yearly });

      expect(recurrences.progress.get(recurrence.id)?.through).toBe('2027-04-01');
      clock.instant = new Date('2027-01-02T12:00:00.000Z');
      await useCase.generateDue();
      expect(recurrences.progress.get(recurrence.id)?.through).toBe('2028-01-01');
    });

    it('creates the occurrences that enter the 90 days as time goes by', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      clock.instant = new Date('2027-01-20T12:00:00.000Z');

      await useCase.generateDue();

      expect(occurrences.dates(recurrence.id).at(-1)).toBe('2027-04-16');
    });

    it('marks a recurrence without occurrences to come as complete', async () => {
      const twice = { ...fridays, end: { kind: 'count', count: 2 } } as const;
      const { recurrence } = await useCase.create(MANAGER, { ...input, rule: twice });
      clock.instant = new Date('2027-01-09T12:00:00.000Z');

      await useCase.generateDue();

      expect(recurrences.progress.get(recurrence.id)?.complete).toBe(true);
      expect(await useCase.list(MANAGER, MINISTRY)).toEqual([]);
    });

    it('goes on with the other recurrences when one fails, and tells only the kind of error', async () => {
      const saturdays: RecurrenceRule = {
        ...fridays,
        pattern: { frequency: 'weekly', interval: 1, weekdays: [SATURDAY] },
      };
      const broken = await useCase.create(MANAGER, input);
      const healthy = await useCase.create(MANAGER, { ...input, rule: saturdays });
      occurrences.failing.add(broken.recurrence.id);
      clock.instant = new Date('2027-01-20T12:00:00.000Z');

      const report = await useCase.generateDue();

      expect(occurrences.dates(healthy.recurrence.id).at(-1)).toBe('2027-04-17');
      expect(report).toEqual({ failures: ['TypeError'] });
    });

    it('does not create occurrences for an ended recurrence', async () => {
      const { recurrence } = await useCase.create(MANAGER, input);
      await useCase.end(MANAGER, recurrence.id, recurrenceEtag(recurrence), '2027-01-15');
      clock.instant = new Date('2027-02-20T12:00:00.000Z');

      await useCase.generateDue();

      expect(occurrences.dates(recurrence.id)).toEqual(['2027-01-01', '2027-01-08']);
    });
  });
});
