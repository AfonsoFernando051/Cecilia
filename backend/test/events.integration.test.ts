import type { SetlistState } from '@missa/api-client';
import { item, setlistFixtures } from './setlist-fixtures';
import type { MinistryEvent } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';

let api: Harness;
const { account, ministryWith, createMinistry } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const mass = {
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2027-01-10T10:00:00-03:00',
  timezone: 'America/Sao_Paulo',
  location: 'Igreja matriz (fictícia)',
};
const changes = {
  title: 'Missa das 11h',
  startsAt: '2027-01-10T11:00:00-03:00',
  timezone: 'America/Sao_Paulo',
  location: 'Capela (fictícia)',
};

const create = (token: string, ministryId: string, body: Record<string, unknown> = mass) =>
  api.request(`/ministries/${ministryId}/events`, token, { body });

const update = (
  token: string,
  eventId: string,
  version: number | undefined,
  body: Record<string, unknown> = changes,
) =>
  api.request(`/events/${eventId}`, token, {
    method: 'PATCH',
    body,
    ...(version === undefined ? {} : { headers: { 'if-match': `"${version}"` } }),
  });

const cancel = (token: string, eventId: string) =>
  api.request(`/events/${eventId}/cancel`, token, { method: 'POST' });

const finish = (token: string, eventId: string) =>
  api.request(`/events/${eventId}/finish`, token, { method: 'POST' });

const read = async (token: string, eventId: string) =>
  (await (await api.request(`/events/${eventId}`, token)).json()) as MinistryEvent;

/** Ministério com coordenação, um músico e uma missa criada. */
async function ministryWithEvent() {
  const context = await ministryWith('Músicos');
  const response = await create(context.admin.token, context.ministry.id);
  expect(response.status).toBe(201);
  return { ...context, event: (await response.json()) as MinistryEvent };
}

describe('creating and reading events', () => {
  it('stores the start in UTC and tags the first version', async () => {
    const { admin, ministry } = await ministryWith('Músicos');

    const response = await create(admin.token, ministry.id);

    expect(response.status).toBe(201);
    expect(response.headers.get('etag')).toBe('"1"');
    const created = (await response.json()) as MinistryEvent;
    expect(created).toEqual({
      id: expect.any(String),
      ministryId: ministry.id,
      seriesId: created.id,
      // Evento avulso: não veio de uma repetição (ADR-043).
      recurrenceId: null,
      recurrenceDate: null,
      createdBy: admin.userId,
      type: 'mass',
      title: 'Missa das 10h',
      startsAt: '2027-01-10T13:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Igreja matriz (fictícia)',
      status: 'scheduled',
      finishedAt: null,
      version: 1,
    });
    const found = await api.request(`/events/${created.id}`, admin.token);
    expect(found.headers.get('etag')).toBe('"1"');
    expect(await found.json()).toEqual(created);
  });

  it('persists a praise and adoration event without an end date or time', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const response = await create(admin.token, ministry.id, {
      ...mass,
      type: 'praise-adoration',
      title: 'Louvor de teste',
    });

    expect(response.status).toBe(201);
    const created = (await response.json()) as MinistryEvent;
    expect(await read(admin.token, created.id)).toMatchObject({
      type: 'praise-adoration',
      title: 'Louvor de teste',
      endDate: null,
      endTime: null,
    });
  });

  it('persists a fellowship event without an end date or time (BR30)', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const response = await create(admin.token, ministry.id, {
      ...mass,
      type: 'fellowship',
      title: 'Resenha de teste',
    });

    expect(response.status).toBe(201);
    const created = (await response.json()) as MinistryEvent;
    expect(await read(admin.token, created.id)).toMatchObject({
      type: 'fellowship',
      title: 'Resenha de teste',
      endDate: null,
      endTime: null,
    });
  });

  it('persists a novena event without an end date or time (BR41)', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const response = await create(admin.token, ministry.id, {
      ...mass,
      type: 'novena',
      title: 'Novena de teste',
    });

    expect(response.status).toBe(201);
    const created = (await response.json()) as MinistryEvent;
    expect(await read(admin.token, created.id)).toMatchObject({
      type: 'novena',
      title: 'Novena de teste',
      endDate: null,
      endTime: null,
    });
  });

  it('persists a wedding event without an end date or time (BR63)', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const response = await create(admin.token, ministry.id, {
      ...mass,
      type: 'wedding',
      title: 'Casamento de teste',
    });

    expect(response.status).toBe(201);
    const created = (await response.json()) as MinistryEvent;
    expect(await read(admin.token, created.id)).toMatchObject({
      type: 'wedding',
      title: 'Casamento de teste',
      endDate: null,
      endTime: null,
    });
  });

  it('refuses a type of event that does not exist', async () => {
    const { admin, ministry } = await ministryWith('Músicos');

    const response = await create(admin.token, ministry.id, { ...mass, type: 'resenha' });

    expect(response.status).toBe(400);
  });

  it('lists the events of a ministry ordered by start, for any member', async () => {
    const { admin, guest, ministry } = await ministryWith('Músicos');
    await create(admin.token, ministry.id, { ...mass, startsAt: '2027-02-01T13:00:00Z' });
    await create(admin.token, ministry.id, {
      ...mass,
      type: 'rehearsal',
      title: ' Ensaio ',
      location: ' Salão ',
      startsAt: '2027-01-05T22:00:00Z',
    });

    const response = await api.request(`/ministries/${ministry.id}/events`, guest.token);

    expect(response.status).toBe(200);
    const events = (await response.json()) as MinistryEvent[];
    expect(events.map((event) => [event.title, event.location, event.startsAt])).toEqual([
      ['Ensaio', 'Salão', '2027-01-05T22:00:00.000Z'],
      ['Missa das 10h', 'Igreja matriz (fictícia)', '2027-02-01T13:00:00.000Z'],
    ]);
  });

  it('refuses invalid fields and properties the client cannot set', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const invalid = [
      { ...mass, title: ' ' },
      { ...mass, title: 'x'.repeat(121) },
      { ...mass, location: '' },
      { ...mass, type: 'show' },
      { ...mass, startsAt: 'domingo' },
      { ...mass, startsAt: '2027-01-10T10:00:00' },
      { ...mass, timezone: 'Marte/Olimpo' },
      { ...mass, timezone: '-03:00' },
      { ...mass, status: 'cancelled' },
      { ...mass, ministryId: randomUUID() },
    ];

    for (const body of invalid) {
      expect((await create(admin.token, ministry.id, body)).status, JSON.stringify(body)).toBe(400);
    }
    const events = await api.request(`/ministries/${ministry.id}/events`, admin.token);
    expect(await events.json()).toEqual([]);
  });
});

describe('who may act on events', () => {
  it('lets only who has manage_events create, change and cancel', async () => {
    const { guest, ministry, event } = await ministryWithEvent();

    const attempts = await Promise.all([
      create(guest.token, ministry.id),
      update(guest.token, event.id, 1),
      cancel(guest.token, event.id),
      finish(guest.token, event.id),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([403, 403, 403, 403]);
    expect(await read(guest.token, event.id)).toEqual(event);
  });

  it('isolates events between ministries and accounts', async () => {
    const { admin, ministry, event } = await ministryWithEvent();
    const stranger = await account();

    const attempts = await Promise.all([
      api.request(`/ministries/${ministry.id}/events`, stranger.token),
      api.request(`/events/${event.id}`, stranger.token),
      create(stranger.token, ministry.id),
      update(stranger.token, event.id, 1),
      cancel(stranger.token, event.id),
      finish(stranger.token, event.id),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([403, 403, 403, 403, 403, 403]);
    expect((await api.request(`/events/${randomUUID()}`, admin.token)).status).toBe(404);
    expect((await api.request(`/ministries/${randomUUID()}/events`, admin.token)).status).toBe(404);
    expect((await api.request('/events/nao-e-uuid', admin.token)).status).toBe(400);
    expect((await api.request(`/events/${event.id}`)).status).toBe(401);
  });

  it('removes access to events as soon as the membership is removed', async () => {
    const { admin, guest, ministry, event, guestMemberId } = await ministryWithEvent();

    await api.request(`/ministries/${ministry.id}/members/${guestMemberId}`, admin.token, {
      method: 'PATCH',
      body: { status: 'revoked' },
    });

    expect((await api.request(`/events/${event.id}`, guest.token)).status).toBe(403);
  });
});

describe('finishing events', () => {
  const started = { ...mass, startsAt: '2020-01-10T10:00:00-03:00' };

  async function startedEvent() {
    const context = await ministryWith('Músicos');
    const created = await create(context.admin.token, context.ministry.id, started);
    return { ...context, event: (await created.json()) as MinistryEvent };
  }

  it('records when a started event was finished, once', async () => {
    const { admin, event } = await startedEvent();
    expect(event.finishedAt).toBeNull();

    const first = await finish(admin.token, event.id);
    const finished = (await first.json()) as MinistryEvent;
    const again = await finish(admin.token, event.id);

    expect(first.status).toBe(200);
    expect(first.headers.get('etag')).toBe('"2"');
    expect(finished).toEqual({ ...event, finishedAt: expect.any(String), version: 2 });
    expect(await again.json()).toEqual(finished);
    expect(await read(admin.token, event.id)).toEqual(finished);
  });

  it('refuses an event that has not started, a retreat and a cancelled event', async () => {
    const { admin, ministry, event } = await ministryWithEvent();
    const retreat = await create(admin.token, ministry.id, {
      ...started,
      type: 'retreat',
      endDate: '2020-01-12',
    });
    const { id: retreatId } = (await retreat.json()) as MinistryEvent;
    const { admin: other, event: toCancel } = await startedEvent();
    await cancel(other.token, toCancel.id);

    const early = await finish(admin.token, event.id);
    const withEnd = await finish(admin.token, retreatId);
    const cancelled = await finish(other.token, toCancel.id);

    expect([early.status, withEnd.status, cancelled.status]).toEqual([400, 400, 409]);
    expect(await errorMessage(early)).toBe('event-not-started');
    expect(await errorMessage(withEnd)).toBe('event-finish-not-allowed');
    expect(await errorMessage(cancelled)).toBe('event-cancelled');
  });
});

describe('changing events', () => {
  it('changes the editable fields, keeps the type and advances the version', async () => {
    const { admin, event } = await ministryWithEvent();

    const response = await update(admin.token, event.id, 1);

    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toBe('"2"');
    const updated = {
      ...event,
      title: 'Missa das 11h',
      startsAt: '2027-01-10T14:00:00.000Z',
      location: 'Capela (fictícia)',
      version: 2,
    };
    expect(await response.json()).toEqual(updated);
    expect(await read(admin.token, event.id)).toEqual(updated);
  });

  it('requires If-Match and refuses an outdated version', async () => {
    const { admin, event } = await ministryWithEvent();

    expect((await update(admin.token, event.id, undefined)).status).toBe(428);
    const stale = await update(admin.token, event.id, 7);

    expect(stale.status).toBe(412);
    expect(await errorMessage(stale)).toBe('stale-event');
    expect(await read(admin.token, event.id)).toEqual(event);
  });

  it('applies only one of several simultaneous edits of the same version', async () => {
    const { admin, event } = await ministryWithEvent();

    const responses = await Promise.all(
      ['A', 'B', 'C', 'D'].map((title) => update(admin.token, event.id, 1, { ...changes, title })),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([200, 412, 412, 412]);
    expect((await read(admin.token, event.id)).version).toBe(2);
  });

  it('does not let an edit change type or status', async () => {
    const { admin, event } = await ministryWithEvent();

    for (const extra of [{ type: 'rehearsal' }, { status: 'cancelled' }]) {
      expect((await update(admin.token, event.id, 1, { ...changes, ...extra })).status).toBe(400);
    }
  });

  it('cancels once, definitively', async () => {
    const { admin, event } = await ministryWithEvent();

    const first = await cancel(admin.token, event.id);
    const again = await cancel(admin.token, event.id);

    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ...event, status: 'cancelled', version: 2 });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ ...event, status: 'cancelled', version: 2 });
    const edit = await update(admin.token, event.id, 2);
    expect(edit.status).toBe(409);
    expect(await errorMessage(edit)).toBe('event-cancelled');
  });
});

describe('transferring an event', () => {
  const transfer = (token: string, event: MinistryEvent, ministryId: string) =>
    api.request(`/events/${event.id}/transfer`, token, {
      method: 'POST',
      body: { ministryId },
      headers: { 'if-match': `"${event.version}"` },
    });

  it('moves the original event, location binding, saved draft and published revision', async () => {
    const { admin, guest, event, ministry } = await ministryWithEvent();
    const destination = await createMinistry(admin.token);
    const { publishedSong, save, publish } = setlistFixtures(() => api);
    const song = await publishedSong();
    const path = `/events/${event.id}/setlist`;
    const state = async () => (await (await api.request(path, admin.token)).json()) as SetlistState;
    expect((await save(admin.token, event.id, 1, [item(song, 'published')])).status).toBe(200);
    expect((await publish(admin.token, event.id)).status).toBe(200);
    expect((await save(admin.token, event.id, 2, [item(song, 'saved-draft')])).status).toBe(200);
    const before = await state();

    const response = await transfer(admin.token, event, destination.id);
    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toBe('"2"');
    const moved = { ...event, ministryId: destination.id, version: 2 };
    expect(await response.json()).toEqual(moved);
    expect(await state()).toEqual(before);
    expect(
      await (await api.request(`/ministries/${ministry.id}/events`, admin.token)).json(),
    ).toEqual([]);
    expect(
      await (await api.request(`/ministries/${destination.id}/events`, admin.token)).json(),
    ).toEqual([moved]);
    const locations = await api.request(`/ministries/${destination.id}/locations`, admin.token);
    expect(await locations.json()).toEqual([{ id: expect.any(String), name: event.location }]);
    expect((await api.request(path, guest.token)).status).toBe(403);
    expect((await api.request(`${path}/pdf/published`, guest.token)).status).toBe(403);
    expect((await transfer(admin.token, event, ministry.id)).status).toBe(412);
  });

  it('moves from a personal space but refuses an unauthorized destination', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const outsider = await account();
    const another = await createMinistry(outsider.token);
    const response = await api.request('/me/personal-space', admin.token, { method: 'PUT' });
    const personal = (await response.json()) as { id: string };
    const event = (await (await create(admin.token, personal.id)).json()) as MinistryEvent;

    expect((await transfer(admin.token, event, another.id)).status).toBe(403);
    expect((await transfer(admin.token, event, personal.id)).status).toBe(400);
    expect((await transfer(admin.token, event, ministry.id)).status).toBe(200);
  });
});
