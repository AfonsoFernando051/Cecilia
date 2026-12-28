/** A escala de músicos (BR59, BR60, ADR-054): quem monta, quem vê, quem responde e quem é avisado. */
import type { Roster, RosterInvitation } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RecordingChannels } from '../src/notifications/application/fakes';
import { RosterNotices } from '../src/notifications/application/roster-notices';
import { PostgresDeliveryLog } from '../src/notifications/infrastructure/postgres-delivery-log';
import { PostgresPushSubscriptions } from '../src/notifications/infrastructure/postgres-push-subscriptions';
import { PostgresRosterNotices } from '../src/notifications/infrastructure/postgres-roster-notices';
import { Rosters } from '../src/rosters';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures, roleNamed } from './ministry-fixtures';
import { recurrenceFixtures, recurringMass } from './recurrence-fixtures';
import { reminderFixtures, sessionOf } from './reminder-fixtures';

const DAY_MS = 24 * 60 * 60 * 1000;

let api: Harness;
const fixtures = ministryFixtures(() => api);
const { insertEvent } = reminderFixtures(() => api);
const recurrences = recurrenceFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const voice: Record<string, unknown> = { functions: ['voice'], customFunctions: [] };

const read = (token: string, eventId: string) => api.request(`/events/${eventId}/roster`, token);
const roster = async (token: string, eventId: string) => {
  const response = await read(token, eventId);
  expect(response.status).toBe(200);
  return (await response.json()) as Roster;
};
const assign = (token: string, eventId: string, userId: string, body = voice) =>
  api.request(`/events/${eventId}/roster/${userId}`, token, { method: 'PUT', body });
const remove = (token: string, eventId: string, userId: string) =>
  api.request(`/events/${eventId}/roster/${userId}`, token, { method: 'DELETE' });
const answer = (token: string, eventId: string, body: Record<string, unknown>) =>
  api.request(`/events/${eventId}/roster-answer`, token, { method: 'PUT', body });
/** Muda só os campos dados, na versão atual do evento. */
async function edit(token: string, eventId: string, changes: Partial<MinistryEvent>) {
  const current = await api.request(`/events/${eventId}`, token);
  const event = (await current.json()) as MinistryEvent;
  const { title, startsAt, endDate, endTime, timezone, location } = { ...event, ...changes };
  const saved = await api.request(`/events/${eventId}`, token, {
    method: 'PATCH',
    body: { title, startsAt, endDate, endTime, timezone, location },
    headers: { 'If-Match': current.headers.get('etag') ?? '' },
  });
  expect(saved.status).toBe(200);
}
const invitations = async (token: string) =>
  (await (await api.request('/me/roster-invitations', token)).json()) as RosterInvitation[];

/** A coordenação, um músico e uma missa por vir. */
async function choir(startsInMs = 10 * DAY_MS) {
  const { admin, guest, ministry, guestMemberId } = await fixtures.ministryWith('Músicos');
  const eventId = await insertEvent(ministry.id, admin.userId, { startsInMs });
  return { admin, musician: guest, ministry, musicianMemberId: guestMemberId, eventId };
}

describe('the roster of an event', () => {
  it('is put together by the coordination and seen by every member', async () => {
    const { admin, musician, eventId } = await choir();

    const response = await assign(admin.token, eventId, musician.userId, {
      functions: ['guitar', 'voice'],
      customFunctions: [' Sanfona '],
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const entry = {
      userId: musician.userId,
      displayName: expect.any(String),
      functions: ['voice', 'guitar'],
      customFunctions: ['Sanfona'],
      answer: 'pending',
      reason: null,
    };
    expect(await response.json()).toEqual({ entries: [entry], usedFunctions: ['Sanfona'] });
    expect(await roster(musician.token, eventId)).toEqual({ entries: [entry], usedFunctions: [] });
  });

  it('is closed to who is not in the ministry and unchangeable by musicians', async () => {
    const { admin, musician, eventId } = await choir();
    const stranger = await fixtures.account();

    expect((await read(stranger.token, eventId)).status).toBe(403);
    expect((await assign(stranger.token, eventId, stranger.userId)).status).toBe(403);
    expect((await answer(stranger.token, eventId, { answer: 'going' })).status).toBe(403);
    expect((await api.request(`/events/${eventId}/roster`)).status).toBe(401);
    expect((await assign(musician.token, eventId, musician.userId)).status).toBe(403);
    expect((await remove(musician.token, eventId, admin.userId)).status).toBe(403);
    const refused = await assign(admin.token, eventId, stranger.userId);
    expect(refused.status).toBe(400);
    expect(await errorMessage(refused)).toBe('not-a-member');
  });

  it.each([
    { functions: [], customFunctions: [] },
    { functions: ['kazoo'], customFunctions: [] },
    { functions: ['voice'], customFunctions: ['x'.repeat(41)] },
    { functions: ['voice'], customFunctions: [], extra: true },
  ])('refuses %j as functions', async (body) => {
    const { admin, musician, eventId } = await choir();

    expect((await assign(admin.token, eventId, musician.userId, body)).status).toBe(400);
  });

  it('keeps the answer when the functions change, and forgets it when the person leaves', async () => {
    const { admin, musician, eventId } = await choir();
    await assign(admin.token, eventId, musician.userId);
    await answer(musician.token, eventId, { answer: 'going' });

    await assign(admin.token, eventId, musician.userId, {
      functions: ['bass'],
      customFunctions: [],
    });
    expect((await roster(admin.token, eventId)).entries[0]).toMatchObject({
      functions: ['bass'],
      answer: 'going',
    });

    expect((await remove(admin.token, eventId, musician.userId)).status).toBe(200);
    expect((await remove(admin.token, eventId, musician.userId)).status).toBe(200);
    await assign(admin.token, eventId, musician.userId);
    expect((await roster(admin.token, eventId)).entries[0]?.answer).toBe('pending');
  });

  it('shows the reason of who cannot go only to the coordination and to the person', async () => {
    const { admin, musician, ministry, eventId } = await choir();
    const role = (await fixtures.detail(admin.token, ministry.id)).roles.find(
      ({ name }) => name === 'Músicos',
    );
    const { code } = await fixtures.issue(admin.token, ministry.id, role?.id ?? '');
    const colleague = await fixtures.account();
    await fixtures.accept(colleague.token, code);
    await assign(admin.token, eventId, musician.userId);

    const sent = await answer(musician.token, eventId, { answer: 'not_going', reason: 'Viagem' });

    expect(sent.status).toBe(200);
    const reasonFor = async (token: string) => (await roster(token, eventId)).entries[0]?.reason;
    expect(await reasonFor(admin.token)).toBe('Viagem');
    expect(await reasonFor(musician.token)).toBe('Viagem');
    expect(await reasonFor(colleague.token)).toBeNull();
    await answer(musician.token, eventId, { answer: 'going' });
    expect(await reasonFor(admin.token)).toBeNull();
  });

  it('takes no answer from who is not on it, nor after the start or a cancellation', async () => {
    const { admin, musician, eventId } = await choir();
    const absent = await answer(musician.token, eventId, { answer: 'going' });
    expect(absent.status).toBe(404);
    expect(await errorMessage(absent)).toBe('not-on-roster');
    await assign(admin.token, eventId, musician.userId);

    await api.database.query(
      "UPDATE events SET starts_at = now() - interval '1 minute' WHERE id = $1",
      [eventId],
    );
    const late = await answer(musician.token, eventId, { answer: 'going' });
    expect(late.status).toBe(409);
    expect(await errorMessage(late)).toBe('event-started');
    // Uma falta de última hora ainda pode ser coberta.
    expect((await assign(admin.token, eventId, admin.userId)).status).toBe(200);

    await api.request(`/events/${eventId}/cancel`, admin.token, { method: 'POST' });
    const cancelled = await assign(admin.token, eventId, admin.userId);
    expect(cancelled.status).toBe(409);
    expect(await errorMessage(cancelled)).toBe('event-cancelled');
  });

  it('leaves out who was removed from the ministry', async () => {
    const { admin, musician, ministry, musicianMemberId, eventId } = await choir();
    await assign(admin.token, eventId, musician.userId);

    await api.database.query("UPDATE ministry_members SET status = 'revoked' WHERE id = $1", [
      musicianMemberId,
    ]);

    expect((await roster(admin.token, eventId)).entries).toEqual([]);
    expect(await invitations(musician.token)).toEqual([]);
    expect(ministry.id).toBeTruthy();
  });

  it('starts empty for who left the ministry and came back', async () => {
    const { admin, musician, ministry, musicianMemberId, eventId } = await choir();
    const elsewhere = await choir();
    await assign(admin.token, eventId, musician.userId);
    await assign(admin.token, eventId, admin.userId);
    await assign(elsewhere.admin.token, elsewhere.eventId, elsewhere.musician.userId);
    await answer(musician.token, eventId, { answer: 'not_going', reason: 'Viagem' });

    const left = await api.request(
      `/ministries/${ministry.id}/members/${musicianMemberId}`,
      admin.token,
      { method: 'PATCH', body: { status: 'revoked' } },
    );
    expect(left.status).toBe(200);
    const found = await fixtures.detail(admin.token, ministry.id);
    const { code } = await fixtures.issue(admin.token, ministry.id, roleNamed(found, 'Músicos'));
    expect((await fixtures.accept(musician.token, code)).status).toBe(200);

    const { entries } = await roster(admin.token, eventId);
    expect(entries.map(({ userId }) => userId)).toEqual([admin.userId]);
    // A escala dos outros ministérios não muda.
    expect((await roster(elsewhere.admin.token, elsewhere.eventId)).entries).toHaveLength(1);
  });

  it('does not go along when the event moves to another ministry', async () => {
    const { admin, musician, eventId } = await choir();
    const target = await fixtures.ministryWith('Músicos');
    const join = async (token: string, role: string) => {
      const roleId = roleNamed(target.found, role);
      const { code } = await fixtures.issue(target.admin.token, target.ministry.id, roleId);
      expect((await fixtures.accept(token, code)).status).toBe(200);
    };
    await join(admin.token, 'Coordenação');
    await join(musician.token, 'Músicos');
    await assign(admin.token, eventId, musician.userId);
    await answer(musician.token, eventId, { answer: 'not_going', reason: 'Só para a origem' });

    const event = await api.request(`/events/${eventId}`, admin.token);
    const moved = await api.request(`/events/${eventId}/transfer`, admin.token, {
      body: { ministryId: target.ministry.id },
      headers: { 'If-Match': event.headers.get('etag') ?? '' },
    });

    expect(moved.status).toBe(200);
    expect((await roster(target.admin.token, eventId)).entries).toEqual([]);
  });

  it('asks everyone again when the date changes, but not who changed it', async () => {
    const { admin, musician, eventId } = await choir();
    await assign(admin.token, eventId, musician.userId);
    await assign(admin.token, eventId, admin.userId);
    await answer(musician.token, eventId, { answer: 'not_going', reason: 'Viagem' });
    const answers = async () =>
      Object.fromEntries(
        (await roster(admin.token, eventId)).entries.map((entry) => [
          entry.userId,
          [entry.answer, entry.reason],
        ]),
      );

    await edit(admin.token, eventId, { title: 'Outro título' });
    expect((await answers())[musician.userId]).toEqual(['not_going', 'Viagem']);

    await edit(admin.token, eventId, { startsAt: new Date(Date.now() + 9 * DAY_MS).toISOString() });
    expect(await answers()).toEqual({
      [musician.userId]: ['pending', null],
      [admin.userId]: ['going', null],
    });
    expect((await invitations(musician.token)).map(({ event }) => event.id)).toEqual([eventId]);
  });

  it('is of each date', async () => {
    const { admin, musician, ministry, eventId } = await choir();
    const other = await insertEvent(ministry.id, admin.userId, {
      startsInMs: 11 * DAY_MS,
      seriesId: eventId,
    });

    await assign(admin.token, eventId, musician.userId);

    expect((await roster(admin.token, other)).entries).toEqual([]);
  });
});

describe('the invitations waiting for an answer', () => {
  it('come from every ministry, in order, until the person answers or the event starts', async () => {
    const first = await choir(20 * DAY_MS);
    const sooner = await insertEvent(first.ministry.id, first.admin.userId, {
      startsInMs: 5 * DAY_MS,
      title: 'Ensaio',
    });
    const past = await insertEvent(first.ministry.id, first.admin.userId, { startsInMs: -DAY_MS });
    for (const eventId of [first.eventId, sooner, past])
      await assign(first.admin.token, eventId, first.musician.userId);

    const waiting = await invitations(first.musician.token);

    expect(waiting.map(({ event }) => event.id)).toEqual([sooner, first.eventId]);
    expect(waiting[0]).toMatchObject({ ...voice, event: { title: 'Ensaio' } });
    await answer(first.musician.token, sooner, { answer: 'not_going' });
    expect((await invitations(first.musician.token)).map(({ event }) => event.id)).toEqual([
      first.eventId,
    ]);
  });
});

describe('an occurrence of a repetition with someone on the roster', () => {
  it('stays as an event of its own when the repetition ends (BR43)', async () => {
    const { admin, ministry } = await fixtures.ministryWith('Músicos');
    const startsOn = new Date(Date.now() + 2 * DAY_MS).toISOString().slice(0, 10);
    const { recurrence, firstOccurrence } = await recurrences.created(
      admin.token,
      ministry.id,
      recurringMass({
        startsOn,
        pattern: { frequency: 'daily', interval: 1 },
        end: { kind: 'count', count: 3 },
      }),
    );
    await assign(admin.token, firstOccurrence.id, admin.userId);

    const ended = await recurrences.end(admin.token, recurrence, startsOn);

    expect(((await ended.json()) as { releasedCount: number }).releasedCount).toBe(1);
    const events = (await (
      await api.request(`/ministries/${ministry.id}/events`, admin.token)
    ).json()) as MinistryEvent[];
    expect(events.map(({ id }) => id)).toEqual([firstOccurrence.id]);
    expect((await roster(admin.token, firstOccurrence.id)).entries).toHaveLength(1);
  });
});

describe('the reason of who could not go', () => {
  it('is erased thirty days after the event, and the answer stays', async () => {
    const { admin, musician, ministry, eventId: old } = await choir();
    const recent = await insertEvent(ministry.id, admin.userId, { startsInMs: 5 * DAY_MS });
    for (const eventId of [old, recent]) {
      await assign(admin.token, eventId, musician.userId);
      await answer(musician.token, eventId, { answer: 'not_going', reason: 'Viagem' });
    }
    const startedAgo = (eventId: string, days: number) =>
      api.database.query(
        "UPDATE events SET starts_at = now() - $2 * interval '1 day' WHERE id = $1",
        [eventId, days],
      );
    await startedAgo(old, 31);
    await startedAgo(recent, 29);

    await api.get(Rosters).forgetOldReasons();

    expect((await roster(admin.token, old)).entries[0]).toMatchObject({
      answer: 'not_going',
      reason: null,
    });
    expect((await roster(admin.token, recent)).entries[0]?.reason).toBe('Viagem');
  });
});

describe('erasing an account', () => {
  it('takes the person off the rosters and keeps the ones they put together', async () => {
    const { admin, musician, eventId } = await choir();
    await assign(admin.token, eventId, musician.userId);
    await answer(musician.token, eventId, { answer: 'not_going', reason: 'Viagem' });
    await assign(admin.token, eventId, admin.userId);

    await api.get(Rosters).eraseOf(musician.userId);
    await api.get(Rosters).eraseOf(admin.userId);

    const { rows } = await api.database.query(
      'SELECT 1 FROM roster_entries WHERE user_id = ANY ($1) OR assigned_by = ANY ($1)',
      [[admin.userId, musician.userId]],
    );
    expect(rows).toEqual([]);
  });
});

describe('the notices of the roster', () => {
  /** Uma rodada com o banco de verdade e um serviço de push de mentira. */
  async function round() {
    const channels = new RecordingChannels();
    await new RosterNotices({
      source: new PostgresRosterNotices(api.database),
      subscriptions: new PostgresPushSubscriptions(api.database),
      deliveries: new PostgresDeliveryLog(api.database),
      channels,
    }).run();
    return (person: { token: string }) =>
      channels.sent
        .filter(({ device }) => device.platform !== 'web' && device.token === deviceOf(person))
        .map(({ notice }) => notice.kind);
  }
  const deviceOf = ({ token }: { token: string }) => `device-${sessionOf(token)}`;
  const activate = (person: { token: string; userId: string }) =>
    api.database.query(
      `INSERT INTO push_subscriptions (id, user_id, session_id, platform, token)
       VALUES (gen_random_uuid(), $1, $2, 'android', $3)`,
      [person.userId, sessionOf(person.token), deviceOf(person)],
    );

  it('go once to who entered the roster, and to who assigned when someone cannot go', async () => {
    const { admin, musician, eventId } = await choir();
    await activate(admin);
    await activate(musician);
    await assign(admin.token, eventId, musician.userId);

    expect((await round())(musician)).toEqual(['roster-assigned']);
    expect((await round())(musician)).toEqual([]);

    await answer(musician.token, eventId, { answer: 'not_going', reason: 'Viagem' });
    const sent = await round();
    expect(sent(admin)).toEqual(['roster-declined']);
    expect(sent(musician)).toEqual([]);
    // Só mudar o motivo não avisa de novo.
    await answer(musician.token, eventId, { answer: 'not_going', reason: 'Trabalho' });
    expect((await round())(admin)).toEqual([]);
  });

  it('remind who did not answer, unless the person turned them off', async () => {
    const { admin, musician, eventId } = await choir(2 * DAY_MS);
    await activate(musician);
    await assign(admin.token, eventId, musician.userId);
    await api.database.query(
      "UPDATE roster_entries SET assigned_at = now() - interval '9 days' WHERE event_id = $1",
      [eventId],
    );
    const preferences = (enabled: boolean) => ({
      setlist: { enabled: true, leadDays: 3, repeatHours: 24 },
      start: { enabled: true, leadMinutes: 60 },
      roster: { enabled },
    });
    const choose = (enabled: boolean) =>
      api.request('/me/notification-preferences', musician.token, {
        method: 'PUT',
        body: preferences(enabled),
      });

    await choose(false);
    expect((await round())(musician)).toEqual([]);
    await choose(true);
    expect((await round())(musician)).toEqual(['roster-reminder']);
  });

  it('ask once for a new answer when the date changes', async () => {
    const { admin, musician, eventId } = await choir();
    await activate(admin);
    await activate(musician);
    await assign(admin.token, eventId, musician.userId);
    await round();
    await answer(musician.token, eventId, { answer: 'going' });

    await edit(admin.token, eventId, { startsAt: new Date(Date.now() + 9 * DAY_MS).toISOString() });

    const sent = await round();
    expect(sent(musician)).toEqual(['roster-rescheduled']);
    expect(sent(admin)).toEqual([]);
    expect((await round())(musician)).toEqual([]);
  });

  it('tell once about a repetition whose time changed, however many dates it has', async () => {
    const { admin, guest: musician, ministry } = await fixtures.ministryWith('Músicos');
    await activate(musician);
    const startsOn = new Date(Date.now() + 5 * DAY_MS).toISOString().slice(0, 10);
    const input = recurringMass({
      startsOn,
      pattern: { frequency: 'daily', interval: 1 },
      end: { kind: 'count', count: 3 },
    });
    const { recurrence } = await recurrences.created(admin.token, ministry.id, input);
    const listed = async () =>
      (await (
        await api.request(`/ministries/${ministry.id}/events`, admin.token)
      ).json()) as MinistryEvent[];
    for (const { id } of await listed()) {
      await assign(admin.token, id, musician.userId);
      await answer(musician.token, id, { answer: 'going' });
    }
    await round();

    const changed = await recurrences.change(admin.token, recurrence, {
      fromDate: startsOn,
      startTime: '08:15',
    });

    expect(changed.status).toBe(200);
    for (const { id } of await listed())
      expect((await roster(admin.token, id)).entries[0]?.answer).toBe('pending');
    expect((await round())(musician)).toEqual(['roster-rescheduled']);
    const [first] = await listed();
    await answer(musician.token, first?.id ?? '', { answer: 'going' });
    expect((await round())(musician)).toEqual([]);
  });

  it('do not reach a coordinator who left the ministry', async () => {
    const { admin, musician, ministry, eventId } = await choir();
    await activate(admin);
    await assign(admin.token, eventId, musician.userId);
    await answer(musician.token, eventId, { answer: 'not_going' });
    await api.database.query(
      "UPDATE ministry_members SET status = 'revoked' WHERE ministry_id = $1 AND user_id = $2",
      [ministry.id, admin.userId],
    );

    expect((await round())(admin)).toEqual([]);
  });
});
