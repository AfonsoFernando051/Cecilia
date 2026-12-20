/**
 * "Só esta data", "Esta e as seguintes" e "Encerrar a repetição" com o relógio da API parado:
 * passado, ocorrência em andamento, cancelada, finalizada, mudanças ao mesmo tempo e permissões
 * (BR43, ADR-043).
 */
import type { SetlistState } from '@missa/api-client';
import type { EventRecurrence, MinistryEvent } from '@missa/domain';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EventRecurrences } from '../src/events/application/recurrences';
import { PostgresOccurrences } from '../src/events/infrastructure/postgres-occurrences';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { recurrenceFixtures, recurringMass, type ChangedRecurrence } from './recurrence-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, createMinistry, ministryWith } = ministryFixtures(() => api);
const { publishedSong, save, publish } = setlistFixtures(() => api);
const { created, change, end, events, occurrencesOf, recurrencesOf, setClock } = recurrenceFixtures(
  () => api,
);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await api?.stop();
});

const FRIDAY = 5;
/** Sexta-feira, 1º de janeiro de 2027, às 9h em Brasília. */
const NEW_YEAR = '2027-01-01T12:00:00.000Z';
const fridays = {
  startsOn: '2027-01-01',
  pattern: { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
  end: { kind: 'never' },
} as const;

/** Toda sexta às 19h desde 1º de janeiro de 2027, com a coordenação e um músico. */
async function fridayMasses() {
  setClock(NEW_YEAR);
  const context = await ministryWith('Músicos');
  const { recurrence } = await created(context.admin.token, context.ministry.id, {
    ...recurringMass(fridays),
  });
  const all = async () => events(context.admin.token, context.ministry.id);
  /** O evento que a regra pôs na data, onde quer que ele esteja agora. */
  const on = async (date: string) => {
    const found = (await all()).filter((event) => event.recurrenceDate === date);
    expect(found.length).toBeLessThanOrEqual(1);
    return found[0];
  };
  const required = async (date: string) => {
    const found = await on(date);
    if (!found) throw new Error(`Faltou a ocorrência de ${date}.`);
    return found;
  };
  return { ...context, recurrence, all, on, required };
}

const patch = (token: string, event: MinistryEvent, body: Record<string, unknown>) =>
  api.request(`/events/${event.id}`, token, {
    method: 'PATCH',
    body: {
      title: event.title,
      startsAt: event.startsAt,
      timezone: event.timezone,
      location: event.location,
      ...body,
    },
    headers: { 'if-match': `"${event.version}"` },
  });

const changedFrom = async (response: Response) => {
  expect(response.status).toBe(200);
  return (await response.json()) as ChangedRecurrence;
};

/** Nenhum dia com duas ocorrências entre os eventos do ministério (BR43). */
function expectOnePerDay(all: readonly MinistryEvent[]) {
  const dates = all.flatMap((event) => (event.recurrenceDate ? [event.recurrenceDate] : []));
  expect(new Set(dates).size).toBe(dates.length);
}

describe('this and the following dates (BR43)', () => {
  it('moves the time and the place from the date on, and keeps the earlier ones', async () => {
    const { admin, ministry, recurrence, required, all } = await fridayMasses();
    const [january1, january8, january15] = await Promise.all(
      ['2027-01-01', '2027-01-08', '2027-01-15'].map(required),
    );

    const { recurrence: next } = await changedFrom(
      await change(admin.token, recurrence, {
        fromDate: '2027-01-15',
        startTime: '20:30',
        location: 'Salão paroquial (fictício)',
      }),
    );

    expect(await required('2027-01-01')).toEqual(january1);
    expect(await required('2027-01-08')).toEqual(january8);
    expect(await required('2027-01-15')).toMatchObject({
      id: january15?.id,
      recurrenceId: next.id,
      startsAt: '2027-01-15T23:30:00.000Z',
      location: 'Salão paroquial (fictício)',
      version: (january15?.version ?? 0) + 1,
    });
    const following = await occurrencesOf(admin.token, ministry.id, next.id);
    expect(following.every(({ location }) => location === 'Salão paroquial (fictício)')).toBe(true);
    const places = await api.request(
      `/ministries/${ministry.id}/locations?search=Sal`,
      admin.token,
    );
    expect(await places.json()).toEqual([
      expect.objectContaining({ name: 'Salão paroquial (fictício)' }),
    ]);
    expectOnePerDay(await all());
  });

  it('keeps as it was the occurrence that already started, finished or not', async () => {
    const { admin, recurrence, required, all } = await fridayMasses();
    // 19h30 em Brasília: a missa das 19h de 15 de janeiro já começou.
    setClock('2027-01-15T22:30:00.000Z');
    const started = await required('2027-01-15');
    const finish = await api.request(`/events/${started.id}/finish`, admin.token, {
      method: 'POST',
    });
    expect(finish.status).toBe(200);
    const finished = (await finish.json()) as MinistryEvent;

    const { recurrence: next } = await changedFrom(
      await change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '21:00' }),
    );

    // Só passa para a regra nova: a versão avança porque o vínculo mudou.
    expect(await required('2027-01-15')).toEqual({
      ...finished,
      recurrenceId: next.id,
      version: finished.version + 1,
    });
    expect((await required('2027-01-22')).startsAt).toBe('2027-01-23T00:00:00.000Z');
    expect((await required('2027-01-08')).recurrenceId).toBe(recurrence.id);
    expectOnePerDay(await all());
  });

  it('keeps a cancelled occurrence cancelled, without bringing its date back', async () => {
    const { admin, recurrence, required, all } = await fridayMasses();
    const january22 = await required('2027-01-22');
    const cancel = await api.request(`/events/${january22.id}/cancel`, admin.token, {
      method: 'POST',
    });
    expect(cancel.status).toBe(200);

    await changedFrom(
      await change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:30' }),
    );

    expect(await required('2027-01-22')).toMatchObject({
      id: january22.id,
      status: 'cancelled',
      startsAt: january22.startsAt,
    });
    expectOnePerDay(await all());
  });

  it('keeps the setlist published on an occurrence that follows the new rule', async () => {
    const { admin, guest, recurrence, required } = await fridayMasses();
    const january22 = await required('2027-01-22');
    const song = await publishedSong();
    expect((await save(admin.token, january22.id, 1, [item(song, 'a')])).status).toBe(200);
    expect((await publish(admin.token, january22.id)).status).toBe(200);

    await changedFrom(
      await change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:30' }),
    );

    expect(await required('2027-01-22')).toMatchObject({
      id: january22.id,
      startsAt: '2027-01-22T23:30:00.000Z',
    });
    const setlist = await api.request(`/events/${january22.id}/setlist`, guest.token);
    expect(((await setlist.json()) as SetlistState).published).toMatchObject({
      number: 1,
      items: [expect.objectContaining({ songVersionId: song.versionId })],
    });
  });

  it('keeps for the new rule the times that were still to come in a rule with a count', async () => {
    setClock(NEW_YEAR);
    const { admin, ministry } = await ministryWith('Músicos');
    const tenTimes = { ...fridays, end: { kind: 'count', count: 10 } } as const;
    const { recurrence } = await created(admin.token, ministry.id, recurringMass(tenTimes));

    const { recurrence: next } = await changedFrom(
      await change(admin.token, recurrence, {
        fromDate: '2027-01-29',
        startTime: '20:00',
        end: { kind: 'count', count: 6 },
      }),
    );

    const before = await occurrencesOf(admin.token, ministry.id, recurrence.id);
    const after = await occurrencesOf(admin.token, ministry.id, next.id);
    expect(before).toHaveLength(4);
    expect(after).toHaveLength(6);
    expect(after.at(-1)?.recurrenceDate).toBe('2027-03-05');
  });

  it('undoes everything when the change fails halfway', async () => {
    const { admin, ministry, recurrence, all } = await fridayMasses();
    const before = await all();
    const places = async () =>
      (await api.request(`/ministries/${ministry.id}/locations`, admin.token)).json();
    const placesBefore = await places();
    // A última gravação da mudança, depois do local novo, do fim da regra antiga e da regra nova.
    vi.spyOn(api.get(PostgresOccurrences), 'insertMissing').mockRejectedValueOnce(
      new Error('falha simulada'),
    );

    const response = await change(admin.token, recurrence, {
      fromDate: '2027-01-15',
      startTime: '20:30',
      location: 'Lugar que não pode ficar (fictício)',
    });

    expect(response.status).toBe(500);
    expect(await all()).toEqual(before);
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([recurrence]);
    expect(await places()).toEqual(placesBefore);
  });

  it('refuses a new rule without any date, changing nothing', async () => {
    const { admin, ministry, recurrence, all } = await fridayMasses();
    const before = await all();

    const response = await change(admin.token, recurrence, {
      fromDate: '2027-01-16',
      end: { kind: 'until', until: '2027-01-20' },
    });

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe('recurrence-without-occurrences');
    expect(await all()).toEqual(before);
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([recurrence]);
  });
});

describe('only this date (BR43)', () => {
  it('lets an occurrence saved without changes go on following the rule', async () => {
    const { admin, recurrence, required } = await fridayMasses();
    const january22 = await required('2027-01-22');
    expect((await patch(admin.token, january22, {})).status).toBe(200);

    await changedFrom(
      await change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:30' }),
    );

    expect((await required('2027-01-22')).startsAt).toBe('2027-01-22T23:30:00.000Z');
  });

  it('keeps out of the changes of the rule an occurrence whose place changed', async () => {
    const { admin, recurrence, required } = await fridayMasses();
    const january22 = await required('2027-01-22');
    const moved = await patch(admin.token, january22, { location: 'Casa de retiro (fictícia)' });
    expect(moved.status).toBe(200);

    await changedFrom(
      await change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:30' }),
    );

    expect(await required('2027-01-22')).toMatchObject({
      startsAt: january22.startsAt,
      location: 'Casa de retiro (fictícia)',
    });
  });
});

describe('ending the recurrence (BR43)', () => {
  it('keeps the occurrence that already started and removes the empty ones after it', async () => {
    const { admin, ministry, recurrence, required, all } = await fridayMasses();
    setClock('2027-01-15T22:30:00.000Z');
    const started = await required('2027-01-15');

    const response = await end(admin.token, recurrence, '2027-01-15');

    expect((await changedFrom(response)).releasedCount).toBe(0);
    expect(await required('2027-01-15')).toEqual(started);
    expect((await all()).map(({ recurrenceDate }) => recurrenceDate).sort()).toEqual([
      '2027-01-01',
      '2027-01-08',
      '2027-01-15',
    ]);
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([]);
  });
});

describe('changes at the same time', () => {
  it('accepts one of two changes from the same version and refuses the other', async () => {
    const { admin, ministry, recurrence, all } = await fridayMasses();

    const responses = await Promise.all([
      change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:00' }),
      change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '21:00' }),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await recurrencesOf(admin.token, ministry.id)).toHaveLength(1);
    expectOnePerDay(await all());
  });

  it('creates no date twice when the routine runs during a change', async () => {
    const { admin, recurrence, all } = await fridayMasses();
    await api.database.query('UPDATE event_recurrences SET generated_until = NULL WHERE id = $1', [
      recurrence.id,
    ]);

    const [changed, round] = await Promise.all([
      change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:00' }),
      api.get(EventRecurrences).generateDue(),
    ]);

    expect(changed.status).toBe(200);
    expect(round.failures).toEqual([]);
    expectOnePerDay(await all());
  });

  it('keeps either the edit of only this date or the change of the following ones', async () => {
    const { admin, recurrence, required } = await fridayMasses();
    const january22 = await required('2027-01-22');

    const [edited, changed] = await Promise.all([
      patch(admin.token, january22, { title: 'Missa com o bispo (fictícia)' }),
      change(admin.token, recurrence, { fromDate: '2027-01-15', startTime: '20:30' }),
    ]);

    expect(changed.status).toBe(200);
    const after = await required('2027-01-22');
    if (edited.status === 200) {
      expect(after).toMatchObject({
        title: 'Missa com o bispo (fictícia)',
        startsAt: january22.startsAt,
      });
    } else {
      expect(edited.status).toBe(412);
      expect(after).toMatchObject({ title: january22.title, startsAt: '2027-01-22T23:30:00.000Z' });
    }
  });

  it('loses no setlist saved while the recurrence ends', async () => {
    const { admin, recurrence, required, all } = await fridayMasses();
    const january29 = await required('2027-01-29');
    const song = await publishedSong();

    const [saved, ended] = await Promise.all([
      save(admin.token, january29.id, 1, [item(song, 'a')]),
      end(admin.token, recurrence, '2027-01-15'),
    ]);

    expect(ended.status).toBe(200);
    const kept = (await all()).find(({ id }) => id === january29.id);
    if (saved.status === 200) {
      expect(kept).toMatchObject({ recurrenceId: null });
      const setlist = await api.request(`/events/${january29.id}/setlist`, admin.token);
      expect(((await setlist.json()) as SetlistState).draft.items).toHaveLength(1);
    } else {
      expect(saved.status).toBe(404);
      expect(kept).toBeUndefined();
    }
  });
});

describe('permissions and isolation (BR42, BR03)', () => {
  it('refuses to change or end a recurrence to whoever cannot manage events', async () => {
    const { guest, recurrence, required } = await fridayMasses();
    const january22 = await required('2027-01-22');

    const changed = await change(guest.token, recurrence, { fromDate: '2027-01-15' });
    const ended = await end(guest.token, recurrence, '2027-01-15');
    const edited = await patch(guest.token, january22, { title: 'Outra missa' });
    const cancelled = await api.request(`/events/${january22.id}/cancel`, guest.token, {
      method: 'POST',
    });

    expect([changed.status, ended.status, edited.status, cancelled.status]).toEqual([
      403, 403, 403, 403,
    ]);
  });

  it('keeps the recurrence away from who manages events in another ministry', async () => {
    const { recurrence } = await fridayMasses();
    const other = await account();
    await createMinistry(other.token);

    const read = await api.request(`/recurrences/${recurrence.id}`, other.token);
    const changed = await change(other.token, recurrence, { fromDate: '2027-01-15' });
    const ended = await end(other.token, recurrence, '2027-01-15');

    expect([read.status, changed.status, ended.status]).toEqual([403, 403, 403]);
  });

  it('answers not found for a recurrence that does not exist', async () => {
    const { admin, recurrence } = await fridayMasses();
    const missing: EventRecurrence = { ...recurrence, id: '00000000-0000-4000-8000-000000000000' };

    expect((await api.request(`/recurrences/${missing.id}`, admin.token)).status).toBe(404);
    expect((await change(admin.token, missing, { fromDate: '2027-01-15' })).status).toBe(404);
    expect((await end(admin.token, missing, '2027-01-15')).status).toBe(404);
  });
});
