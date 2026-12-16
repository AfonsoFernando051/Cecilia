/** Eventos recorrentes, cada ocorrência com o próprio repertório (BR42, BR43, ADR-043). */
import type { SetlistState } from '@missa/api-client';
import {
  generationHorizon,
  localDateOf,
  occurrenceDates,
  toUtcIso,
  type EventRecurrence,
  type MinistryEvent,
  type RecurrenceRule,
} from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EventRecurrences } from '../src/events/application/recurrences';
import { AccountDeletions } from '../src/identity/application/account-deletions';
import { signUp } from './auth-fixtures';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, ministryWith, createMinistry } = ministryFixtures(() => api);
const { publishedSong, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const ZONE = 'America/Sao_Paulo';
const DAY_MS = 24 * 60 * 60 * 1000;

/** A data local daqui a `days` dias, e o dia da semana dela (0 é domingo). */
function dayFromNow(days: number) {
  const date = localDateOf(new Date(Date.now() + days * DAY_MS).toISOString(), ZONE);
  return { date, weekday: new Date(`${date}T12:00:00Z`).getUTCDay() };
}

const start = dayFromNow(2);
/** Toda semana no dia da semana de `start`, às 19h, sem fim. */
const weekly: RecurrenceRule = {
  startsOn: start.date,
  pattern: { frequency: 'weekly', interval: 1, weekdays: [start.weekday as 0] },
  end: { kind: 'never' },
};
const recurring = {
  type: 'mass',
  title: 'Missa semanal (fictícia)',
  location: 'Capela de teste',
  timezone: ZONE,
  startTime: '19:00',
  rule: weekly,
};

interface Created {
  readonly recurrence: EventRecurrence;
  readonly firstOccurrence: MinistryEvent;
}

interface Changed {
  readonly recurrence: EventRecurrence;
  readonly releasedCount: number;
}

const create = (token: string, ministryId: string, body: Record<string, unknown> = recurring) =>
  api.request(`/ministries/${ministryId}/recurrences`, token, { body });

const versioned = (recurrence: EventRecurrence) => ({ 'if-match': `"${recurrence.version}"` });

/** "Esta e as seguintes", com o que a regra já tem e as mudanças dadas. */
const changeBody = (recurrence: EventRecurrence, body: Record<string, unknown>) => ({
  title: recurrence.title,
  location: recurrence.location,
  timezone: recurrence.timezone,
  startTime: recurrence.startTime,
  pattern: recurrence.rule.pattern,
  end: recurrence.rule.end,
  ...body,
});

const change = (token: string, recurrence: EventRecurrence, body: Record<string, unknown>) =>
  api.request(`/recurrences/${recurrence.id}/changes`, token, {
    body: changeBody(recurrence, body),
    headers: versioned(recurrence),
  });

const dayBefore = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);

const end = (token: string, recurrence: EventRecurrence, fromDate: string) =>
  api.request(`/recurrences/${recurrence.id}/end`, token, {
    body: { fromDate },
    headers: versioned(recurrence),
  });

const events = async (token: string, ministryId: string) =>
  (await (await api.request(`/ministries/${ministryId}/events`, token)).json()) as MinistryEvent[];

const recurrencesOf = async (token: string, ministryId: string) =>
  (await (
    await api.request(`/ministries/${ministryId}/recurrences`, token)
  ).json()) as EventRecurrence[];

const occurrencesOf = async (token: string, ministryId: string, recurrenceId: string) =>
  (await events(token, ministryId)).filter((event) => event.recurrenceId === recurrenceId);

const dateOf = (event: MinistryEvent) => localDateOf(event.startsAt, ZONE);

/** Ministério com a coordenação, um músico e a missa semanal já criada. */
async function weeklyMass() {
  const context = await ministryWith('Músicos');
  const response = await create(context.admin.token, context.ministry.id);
  expect(response.status).toBe(201);
  const created = (await response.json()) as Created;
  const occurrences = await occurrencesOf(
    context.admin.token,
    context.ministry.id,
    created.recurrence.id,
  );
  const nth = (index: number) => {
    const found = occurrences[index];
    if (!found) throw new Error(`Faltou a ocorrência ${index}.`);
    return found;
  };
  return { ...context, ...created, occurrences, nth };
}

describe('creating a recurring event (BR42)', () => {
  it('creates the occurrences of the next 90 days, each an event of its own', async () => {
    const { recurrence, firstOccurrence, occurrences } = await weeklyMass();

    const expected = occurrenceDates(weekly, start.date, generationHorizon(ZONE, new Date()));
    expect(occurrences.map(dateOf)).toEqual(expected);
    expect(firstOccurrence).toMatchObject({
      recurrenceId: recurrence.id,
      type: 'mass',
      title: 'Missa semanal (fictícia)',
      location: 'Capela de teste',
      startsAt: toUtcIso(start.date, '19:00', ZONE),
      status: 'scheduled',
    });
    expect(new Set(occurrences.map(({ id }) => id)).size).toBe(occurrences.length);
  });

  it('keeps the setlist of each occurrence apart from the others', async () => {
    const { admin, nth } = await weeklyMass();
    const song = await publishedSong();
    expect((await save(admin.token, nth(0).id, 1, [item(song, 'a')])).status).toBe(200);
    expect((await publish(admin.token, nth(0).id)).status).toBe(200);

    const other = await api.request(`/events/${nth(1).id}/setlist`, admin.token);

    expect(((await other.json()) as SetlistState).published).toBeNull();
  });

  it('shows the recurrences to every member and lets only who manages events create one', async () => {
    const { guest, ministry, recurrence } = await weeklyMass();

    expect(await recurrencesOf(guest.token, ministry.id)).toEqual([recurrence]);
    expect((await api.request(`/recurrences/${recurrence.id}`, guest.token)).status).toBe(200);
    expect((await create(guest.token, ministry.id)).status).toBe(403);
  });

  it('keeps the recurrences of a ministry away from other accounts', async () => {
    const { ministry, recurrence } = await weeklyMass();
    const outsider = await account();

    expect(
      (await api.request(`/ministries/${ministry.id}/recurrences`, outsider.token)).status,
    ).toBe(403);
    expect((await api.request(`/recurrences/${recurrence.id}`, outsider.token)).status).toBe(403);
    expect((await change(outsider.token, recurrence, { fromDate: start.date })).status).toBe(403);
  });

  it('does not pass 30 active recurrences when many are created at once', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    for (let n = 0; n < 25; n += 1) {
      expect((await create(admin.token, ministry.id)).status).toBe(201);
    }

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => create(admin.token, ministry.id)),
    );

    expect(responses.filter(({ status }) => status === 201)).toHaveLength(5);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(5);
    expect(await recurrencesOf(admin.token, ministry.id)).toHaveLength(30);
  }, 60_000);

  it('refuses a retreat, an invalid rule and a rule that never happens', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const never = { ...weekly, end: { kind: 'until', until: start.date } };
    const otherDay = {
      ...never,
      pattern: { ...weekly.pattern, weekdays: [(start.weekday + 1) % 7] },
    };

    expect((await create(admin.token, ministry.id, { ...recurring, type: 'retreat' })).status).toBe(
      400,
    );
    const zero = { ...recurring, rule: { ...weekly, pattern: { ...weekly.pattern, interval: 0 } } };
    expect((await create(admin.token, ministry.id, zero)).status).toBe(400);
    const empty = await create(admin.token, ministry.id, { ...recurring, rule: otherDay });
    expect(empty.status).toBe(400);
    expect(await errorMessage(empty)).toBe('recurrence-without-occurrences');
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([]);
  });
});

describe('changing a recurrence from a date on (BR43)', () => {
  it('moves the following occurrences to the new time, with the same ids', async () => {
    const { admin, ministry, recurrence, nth } = await weeklyMass();

    const response = await change(admin.token, recurrence, {
      fromDate: dateOf(nth(1)),
      startTime: '20:30',
    });

    expect(response.status).toBe(200);
    const changed = (await response.json()) as Changed;
    expect(changed.releasedCount).toBe(0);
    const [first] = await occurrencesOf(admin.token, ministry.id, recurrence.id);
    expect(first).toMatchObject({ id: nth(0).id, startsAt: nth(0).startsAt });
    const following = await occurrencesOf(admin.token, ministry.id, changed.recurrence.id);
    expect(following[0]).toMatchObject({
      id: nth(1).id,
      startsAt: toUtcIso(dateOf(nth(1)), '20:30', ZONE),
    });
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([changed.recurrence]);
  });

  it('removes the empty occurrences that leave the rule and keeps the prepared ones', async () => {
    const { admin, ministry, recurrence, occurrences, nth } = await weeklyMass();
    const song = await publishedSong();
    expect((await save(admin.token, nth(1).id, 1, [item(song, 'a')])).status).toBe(200);
    const edited = await api.request(`/events/${nth(2).id}`, admin.token, {
      method: 'PATCH',
      body: {
        title: 'Missa com o bispo (fictícia)',
        startsAt: nth(2).startsAt,
        timezone: ZONE,
        location: nth(2).location,
      },
      headers: { 'if-match': `"${nth(2).version}"` },
    });
    expect(edited.status).toBe(200);
    const nextDay = (start.weekday + 1) % 7;

    const response = await change(admin.token, recurrence, {
      fromDate: dateOf(nth(1)),
      pattern: { frequency: 'weekly', interval: 1, weekdays: [nextDay] },
    });

    expect(response.status).toBe(200);
    const changed = (await response.json()) as Changed;
    expect(changed.releasedCount).toBe(2);
    const all = await events(admin.token, ministry.id);
    const byId = (id: string) => all.find((event) => event.id === id);
    expect(byId(nth(0).id)?.recurrenceId).toBe(recurrence.id);
    expect(byId(nth(1).id)?.recurrenceId).toBeNull();
    expect(byId(nth(2).id)).toMatchObject({
      recurrenceId: null,
      recurrenceDate: null,
      title: 'Missa com o bispo (fictícia)',
    });
    for (const gone of occurrences.slice(3)) expect(byId(gone.id)).toBeUndefined();
    const following = await occurrencesOf(admin.token, ministry.id, changed.recurrence.id);
    expect(following.length).toBeGreaterThan(10);
    for (const event of following) {
      expect(new Date(`${dateOf(event)}T12:00:00Z`).getUTCDay()).toBe(nextDay);
    }
    const old = (await (
      await api.request(`/recurrences/${recurrence.id}`, admin.token)
    ).json()) as EventRecurrence;
    expect(old.endedAt).not.toBeNull();
    expect(old.rule.end).toEqual({ kind: 'until', until: dayBefore(dateOf(nth(1))) });
  });

  it('keeps an occurrence edited on its own as it is, inside the rule', async () => {
    const { admin, ministry, recurrence, nth } = await weeklyMass();
    const edited = await api.request(`/events/${nth(2).id}`, admin.token, {
      method: 'PATCH',
      body: {
        title: 'Missa com o bispo (fictícia)',
        startsAt: nth(2).startsAt,
        timezone: ZONE,
        location: nth(2).location,
      },
      headers: { 'if-match': `"${nth(2).version}"` },
    });
    expect(edited.status).toBe(200);

    const changed = (await (
      await change(admin.token, recurrence, { fromDate: dateOf(nth(1)), title: 'Missa nova' })
    ).json()) as Changed;

    const following = await occurrencesOf(admin.token, ministry.id, changed.recurrence.id);
    expect(following.find(({ id }) => id === nth(1).id)?.title).toBe('Missa nova');
    expect(following.find(({ id }) => id === nth(2).id)?.title).toBe(
      'Missa com o bispo (fictícia)',
    );
  });

  it('requires the version the person opened', async () => {
    const { admin, recurrence } = await weeklyMass();

    const missing = await api.request(`/recurrences/${recurrence.id}/changes`, admin.token, {
      body: changeBody(recurrence, { fromDate: start.date }),
    });
    const stale = await change(
      admin.token,
      { ...recurrence, version: 0 },
      { fromDate: start.date },
    );

    expect(missing.status).toBe(428);
    expect(stale.status).toBe(412);
    expect(await errorMessage(stale)).toBe('stale-recurrence');
  });

  it('refuses to change the past', async () => {
    const { admin, recurrence } = await weeklyMass();

    const response = await change(admin.token, recurrence, { fromDate: dayFromNow(-1).date });

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe('recurrence-change-in-past');
  });
});

describe('ending a recurrence (BR43)', () => {
  it('removes the empty occurrences and keeps the ones with a setlist as events of their own', async () => {
    const { admin, ministry, recurrence, occurrences, nth } = await weeklyMass();
    const song = await publishedSong();
    expect((await save(admin.token, nth(3).id, 1, [item(song, 'a')])).status).toBe(200);
    expect((await publish(admin.token, nth(3).id)).status).toBe(200);
    // Um repertório salvo sem músicas não conta como preparado.
    expect((await save(admin.token, nth(4).id, 1, [])).status).toBe(200);

    const response = await end(admin.token, recurrence, dateOf(nth(2)));

    expect(response.status).toBe(200);
    const ended = (await response.json()) as Changed;
    expect(ended.releasedCount).toBe(1);
    expect(ended.recurrence.endedAt).not.toBeNull();
    const all = await events(admin.token, ministry.id);
    expect(all.map(({ id }) => id).sort()).toEqual([nth(0).id, nth(1).id, nth(3).id].sort());
    expect(all.find(({ id }) => id === nth(3).id)?.recurrenceId).toBeNull();
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([]);
    expect(occurrences.length).toBeGreaterThan(5);
    expect((await change(admin.token, ended.recurrence, { fromDate: start.date })).status).toBe(
      409,
    );
  });
});

describe('the occurrences of a recurrence', () => {
  it('keep the date the rule gave them when moved on their own', async () => {
    const { admin, nth } = await weeklyMass();
    const ruleDate = dateOf(nth(2));
    const nextDay = new Date(Date.parse(nth(2).startsAt) + DAY_MS).toISOString();

    const moved = await api.request(`/events/${nth(2).id}`, admin.token, {
      method: 'PATCH',
      body: { title: nth(2).title, startsAt: nextDay, timezone: ZONE, location: nth(2).location },
      headers: { 'if-match': `"${nth(2).version}"` },
    });

    expect(moved.status).toBe(200);
    expect(await moved.json()).toMatchObject({ startsAt: nextDay, recurrenceDate: ruleDate });
    expect(nth(0).recurrenceDate).toBe(dateOf(nth(0)));
  });

  it('does not bring back a cancelled date', async () => {
    const { admin, ministry, recurrence, nth } = await weeklyMass();
    expect(
      (await api.request(`/events/${nth(0).id}/cancel`, admin.token, { method: 'POST' })).status,
    ).toBe(200);
    await api.database.query('UPDATE event_recurrences SET generated_until = NULL WHERE id = $1', [
      recurrence.id,
    ]);

    await api.get(EventRecurrences).generateDue();

    const onThatDay = (await occurrencesOf(admin.token, ministry.id, recurrence.id)).filter(
      (event) => dateOf(event) === dateOf(nth(0)),
    );
    expect(onThatDay).toEqual([expect.objectContaining({ id: nth(0).id, status: 'cancelled' })]);
  });

  it('gets no other dates and stays in the ministry', async () => {
    const { admin, nth } = await weeklyMass();
    const destination = await createMinistry(admin.token);

    const dates = await api.request(`/events/${nth(0).id}/dates`, admin.token, {
      body: { startsAt: toUtcIso(dayFromNow(40).date, '08:00', ZONE) },
    });
    const transfer = await api.request(`/events/${nth(0).id}/transfer`, admin.token, {
      body: { ministryId: destination.id },
      headers: { 'if-match': `"${nth(0).version}"` },
    });

    expect(dates.status).toBe(409);
    expect(await errorMessage(dates)).toBe('recurring-event');
    expect(transfer.status).toBe(409);
    expect(await errorMessage(transfer)).toBe('recurring-event');
  });
});

describe('deleting the account (ADR-028)', () => {
  it('erases the recurrences of the personal space with it', async () => {
    const person = await signUp(api);
    const token = person.session.accessToken;
    const space = (await (
      await api.request('/me/personal-space', token, { method: 'PUT' })
    ).json()) as { id: string };
    expect((await create(token, space.id)).status).toBe(201);
    const deletion = await api.request('/me/deletion', token, {
      body: { password: person.password },
    });
    expect(deletion.status).toBeLessThan(300);
    await api.database.query(
      "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
      [person.session.user.id],
    );

    await api.get(AccountDeletions).purgeDue();

    const { rowCount } = await api.database.query(
      'SELECT 1 FROM event_recurrences WHERE ministry_id = $1',
      [space.id],
    );
    expect(rowCount).toBe(0);
  });

  it('erases the space while the routine is creating an occurrence in it', async () => {
    const person = await signUp(api);
    const token = person.session.accessToken;
    const space = (await (
      await api.request('/me/personal-space', token, { method: 'PUT' })
    ).json()) as { id: string };
    const { recurrence } = (await (await create(token, space.id)).json()) as Created;
    await api.request('/me/deletion', token, { body: { password: person.password } });
    await api.database.query(
      "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
      [person.session.user.id],
    );
    // A rotina trava a regra e grava uma ocorrência; a exclusão chega antes de ela terminar. A
    // exclusão trava o espaço, que toda ocorrência nova também trava: ela espera e apaga tudo.
    const routine = await api.database.connect();
    let purging: Promise<unknown> | undefined;
    try {
      await routine.query('BEGIN');
      await routine.query('SELECT id FROM event_recurrences WHERE id = $1 FOR UPDATE', [
        recurrence.id,
      ]);
      await routine.query(
        `INSERT INTO events (ministry_id, type, title, starts_at, timezone, location, location_id,
                             created_by, recurrence_id, recurrence_date)
         SELECT ministry_id, type, title, now() + interval '200 days', timezone, location,
                location_id, created_by, id, (now() + interval '200 days')::date
         FROM event_recurrences WHERE id = $1`,
        [recurrence.id],
      );
      purging = api.get(AccountDeletions).purgeDue();
      await new Promise((resolve) => setTimeout(resolve, 400));
    } finally {
      await routine.query('COMMIT');
      routine.release();
    }

    await purging;

    const left = await api.database.query(
      `SELECT 1 FROM events WHERE ministry_id = $1
       UNION ALL SELECT 1 FROM event_recurrences WHERE ministry_id = $1`,
      [space.id],
    );
    expect(left.rowCount).toBe(0);
  });
});
