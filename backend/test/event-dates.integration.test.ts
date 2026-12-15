/** O mesmo evento em várias datas, com um só repertório (BR39, ADR-040). */
import type { OfflineManifestDto, SetlistState } from '@missa/api-client';
import { EVENT_DATES_MAX, type MinistryEvent } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, ministryWith, createMinistry, invite, accept, detail } = ministryFixtures(
  () => api,
);
const { publishedSong, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

/** A missa de sábado à noite, que é a mesma de domingo de manhã. */
const saturday = {
  type: 'mass',
  title: 'Missa do 4º Domingo do Advento',
  startsAt: '2026-12-19T19:00:00-03:00',
  timezone: 'America/Sao_Paulo',
  location: 'Igreja matriz (fictícia)',
};
const sunday = { startsAt: '2026-12-20T10:00:00-03:00' };

const create = (token: string, ministryId: string, body: Record<string, unknown>) =>
  api.request(`/ministries/${ministryId}/events`, token, { body });

const addDate = (token: string, eventId: string, body: Record<string, unknown>) =>
  api.request(`/events/${eventId}/dates`, token, { body });

const change = (token: string, event: MinistryEvent, changes: Record<string, unknown>) =>
  api.request(`/events/${event.id}`, token, {
    method: 'PATCH',
    body: {
      title: event.title,
      startsAt: event.startsAt,
      timezone: event.timezone,
      location: event.location,
      ...changes,
    },
    headers: { 'if-match': `"${event.version}"` },
  });

const rename = (token: string, event: MinistryEvent, title: string) =>
  change(token, event, { title });

const transfer = (token: string, event: MinistryEvent, ministryId: string) =>
  api.request(`/events/${event.id}/transfer`, token, {
    body: { ministryId },
    headers: { 'if-match': `"${event.version}"` },
  });

const list = async (token: string, ministryId: string) =>
  (await (await api.request(`/ministries/${ministryId}/events`, token)).json()) as MinistryEvent[];

const read = async (token: string, eventId: string) =>
  (await (await api.request(`/events/${eventId}`, token)).json()) as MinistryEvent;

const setlist = async (token: string, eventId: string) =>
  (await (await api.request(`/events/${eventId}/setlist`, token)).json()) as SetlistState;

/** Ministério com coordenação, um músico e a missa do fim de semana nas duas datas. */
async function weekend() {
  const context = await ministryWith('Músicos');
  const response = await create(context.admin.token, context.ministry.id, {
    ...saturday,
    otherDates: [sunday],
  });
  expect(response.status).toBe(201);
  const [first, second] = await list(context.admin.token, context.ministry.id);
  if (!first || !second) throw new Error('Faltou uma das datas.');
  return { ...context, response, first, second };
}

describe('creating an event on several dates', () => {
  it('creates every date, answers with the first and joins them', async () => {
    const { response, first, second } = await weekend();

    expect(response.headers.get('etag')).toBe('"1"');
    expect(await response.json()).toEqual(first);
    expect(first).toMatchObject({ seriesId: first.id, startsAt: '2026-12-19T22:00:00.000Z' });
    expect(second).toEqual({
      ...first,
      id: expect.any(String),
      startsAt: '2026-12-20T13:00:00.000Z',
    });
    expect(second.id).not.toBe(first.id);
  });

  it('keeps the end of each date of a retreat', async () => {
    const { admin, ministry } = await ministryWith('Músicos');

    const response = await create(admin.token, ministry.id, {
      ...saturday,
      type: 'retreat',
      title: 'Retiro de teste',
      startsAt: '2027-03-12T19:00:00-03:00',
      endDate: '2027-03-14',
      endTime: '16:00',
      otherDates: [
        { startsAt: '2027-07-09T19:00:00-03:00', endDate: '2027-07-11', endTime: '15:00' },
      ],
    });

    expect(response.status).toBe(201);
    const dates = await list(admin.token, ministry.id);
    expect(dates.map(({ endDate, endTime }) => [endDate, endTime])).toEqual([
      ['2027-03-14', '16:00'],
      ['2027-07-11', '15:00'],
    ]);
  });

  it('creates nothing when one of the dates is not valid', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const many = Array.from({ length: EVENT_DATES_MAX }, (_, day) => ({
      startsAt: new Date(Date.UTC(2027, 0, 1 + day)).toISOString(),
    }));
    const refused = [
      [[{ startsAt: '2026-12-19T22:00:00Z' }], 'duplicate-event-date'],
      [[sunday, sunday], 'duplicate-event-date'],
      [[{ ...sunday, endDate: '2026-12-21' }], 'end-date-not-allowed'],
    ] as const;

    for (const [otherDates, code] of refused) {
      const response = await create(admin.token, ministry.id, { ...saturday, otherDates });
      expect(response.status, code).toBe(400);
      expect(await errorMessage(response)).toBe(code);
    }
    for (const otherDates of [[{}], [{ ...sunday, title: 'Outro' }], many, sunday]) {
      const response = await create(admin.token, ministry.id, { ...saturday, otherDates });
      expect(response.status).toBe(400);
    }
    expect(await list(admin.token, ministry.id)).toEqual([]);
  });
});

describe('adding a date to an event', () => {
  it('repeats the event, with its place and its creator, whoever adds it', async () => {
    const { admin, ministry, found } = await ministryWith('Músicos');
    const event = (await (
      await create(admin.token, ministry.id, saturday)
    ).json()) as MinistryEvent;
    const coordination = found.roles.find((role) => role.name === 'Coordenação');
    const issued = (await (
      await invite(admin.token, ministry.id, coordination?.id ?? '')
    ).json()) as { code: string };
    const colleague = await account();
    await accept(colleague.token, issued.code);
    expect((await detail(colleague.token, ministry.id)).myCapabilities).toContain('manage_events');

    const response = await addDate(colleague.token, event.id, sunday);

    expect(response.status).toBe(201);
    expect(response.headers.get('etag')).toBe('"1"');
    const added = (await response.json()) as MinistryEvent;
    expect(added).toEqual({
      ...event,
      id: expect.any(String),
      seriesId: event.id,
      startsAt: '2026-12-20T13:00:00.000Z',
      createdBy: admin.userId,
    });
    expect(await list(admin.token, ministry.id)).toEqual([event, added]);
    const { rows } = await api.database.query<{ places: string }>(
      'SELECT count(DISTINCT location_id) AS places FROM events WHERE ministry_id = $1',
      [ministry.id],
    );
    expect(Number(rows[0]?.places)).toBe(1);
  });

  it('brings a cancelled date back as a new one, but not twice', async () => {
    const { admin, ministry, first, second } = await weekend();
    const again = await addDate(admin.token, first.id, sunday);
    expect(again.status).toBe(400);
    expect(await errorMessage(again)).toBe('duplicate-event-date');

    await api.request(`/events/${second.id}/cancel`, admin.token, { method: 'POST' });

    expect((await addDate(admin.token, first.id, sunday)).status).toBe(201);
    expect((await addDate(admin.token, first.id, sunday)).status).toBe(400);
    expect((await list(admin.token, ministry.id)).map(({ status }) => status).sort()).toEqual([
      'cancelled',
      'scheduled',
      'scheduled',
    ]);
  });

  it('accepts only one of simultaneous requests for the same date', async () => {
    const { admin, ministry, first, second } = await weekend();
    const next = { startsAt: '2026-12-27T13:00:00Z' };

    const responses = await Promise.all(
      [first, second, first, second].map(({ id }) => addDate(admin.token, id, next)),
    );

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 400, 400, 400]);
    expect(await list(admin.token, ministry.id)).toHaveLength(3);
  });

  it('refuses people who cannot manage events, cancelled dates and unknown events', async () => {
    const { admin, guest, first, second } = await weekend();
    const next = { startsAt: '2026-12-27T13:00:00Z' };
    await api.request(`/events/${second.id}/cancel`, admin.token, { method: 'POST' });

    expect((await addDate(guest.token, first.id, next)).status).toBe(403);
    expect((await addDate((await account()).token, first.id, next)).status).toBe(403);
    expect((await addDate(admin.token, randomUUID(), next)).status).toBe(404);
    expect((await addDate(admin.token, first.id, { ...next, title: 'Outro' })).status).toBe(400);
    const cancelled = await addDate(admin.token, second.id, next);
    expect(cancelled.status).toBe(409);
    expect(await errorMessage(cancelled)).toBe('event-cancelled');
  });
});

describe('one setlist for every date', () => {
  it('is saved from one date and published from another', async () => {
    const { admin, guest, first, second } = await weekend();
    const items = [item(await publishedSong(), 'entrada', 'A')];

    const saved = await save(admin.token, second.id, 1, items);
    expect(saved.status).toBe(200);
    expect(await setlist(admin.token, first.id)).toMatchObject({
      eventId: first.id,
      draftVersion: 2,
      draft: { items },
    });

    expect((await publish(admin.token, first.id)).status).toBe(200);
    for (const { id } of [first, second]) {
      expect((await setlist(guest.token, id)).published).toMatchObject({ number: 1, items });
      const response = await api.request(`/events/${id}/offline-manifest`, guest.token);
      const { manifest } = (await response.json()) as { manifest: OfflineManifestDto };
      expect(manifest).toMatchObject({ eventId: id, revision: 1 });
      expect(manifest.items.map(({ itemKey }) => itemKey)).toEqual(['entrada']);
      const pdf = await api.request(`/events/${id}/setlist/pdf/published`, guest.token);
      expect(pdf.status).toBe(200);
    }
  });

  it('is already there for a date added after the publication', async () => {
    const { admin, guest, first } = await weekend();
    const items = [item(await publishedSong(), 'entrada')];
    await save(admin.token, first.id, 1, items);
    await publish(admin.token, first.id);

    const response = await addDate(admin.token, first.id, { startsAt: '2027-06-05T22:00:00Z' });
    const added = (await response.json()) as MinistryEvent;

    expect((await setlist(guest.token, added.id)).published).toMatchObject({ number: 1, items });
  });

  it('applies only one of simultaneous saves from different dates', async () => {
    const { admin, first, second } = await weekend();
    const song = await publishedSong();

    const responses = await Promise.all(
      [first, second, first, second].map(({ id }, index) =>
        save(admin.token, id, 1, [item(song, `item-${index}`)]),
      ),
    );

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 412, 412, 412]);
    const states = await Promise.all([first, second].map(({ id }) => setlist(admin.token, id)));
    expect(states[0]?.draft).toEqual(states[1]?.draft);
  });

  it('does not repeat a publication sent again from another date', async () => {
    const { admin, first, second } = await weekend();
    await save(admin.token, first.id, 1, [item(await publishedSong(), 'entrada')]);

    await publish(admin.token, first.id, 'mesma-chave');
    await publish(admin.token, second.id, 'mesma-chave');

    expect((await setlist(admin.token, first.id)).published?.number).toBe(1);
  });

  it('stays apart from the setlist of any other event', async () => {
    const { admin, ministry, first } = await weekend();
    const other = (await (
      await create(admin.token, ministry.id, saturday)
    ).json()) as MinistryEvent;
    await save(admin.token, first.id, 1, [item(await publishedSong(), 'entrada')]);

    expect((await setlist(admin.token, other.id)).draft.items).toEqual([]);
  });
});

describe('changing one of the dates', () => {
  it('renames them all and makes older copies of each stale', async () => {
    const { admin, first, second } = await weekend();

    const response = await rename(admin.token, first, 'Missa da Vigília');

    expect(await response.json()).toEqual({ ...first, title: 'Missa da Vigília', version: 2 });
    expect(await read(admin.token, second.id)).toEqual({
      ...second,
      title: 'Missa da Vigília',
      version: 2,
    });
    expect((await rename(admin.token, second, 'Outro nome')).status).toBe(412);
  });

  it('keeps the time, the place and the status of the others', async () => {
    const { admin, first, second } = await weekend();

    const response = await change(admin.token, first, {
      startsAt: '2026-12-19T21:00:00Z',
      timezone: 'America/Manaus',
      location: 'Capela (fictícia)',
    });
    await api.request(`/events/${first.id}/cancel`, admin.token, { method: 'POST' });

    expect(response.status).toBe(200);
    expect(await read(admin.token, second.id)).toEqual(second);
  });

  it('never leaves two dates starting together, even when both move at once', async () => {
    const { admin, first, second } = await weekend();

    const onto = await change(admin.token, first, { startsAt: second.startsAt });
    expect(onto.status).toBe(400);
    expect(await errorMessage(onto)).toBe('duplicate-event-date');

    const responses = await Promise.all(
      [first, second].map((date) =>
        change(admin.token, date, { startsAt: '2026-12-27T13:00:00Z', location: 'Capela' }),
      ),
    );
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 400]);
  });

  it('lets renames from different dates finish, one after the other', async () => {
    const { admin, first, second } = await weekend();

    const responses = await Promise.all([
      ...['A', 'B', 'C'].map((title) => rename(admin.token, first, title)),
      ...['D', 'E', 'F'].map((title) => rename(admin.token, second, title)),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 412, 412, 412, 412, 412]);
    const titles = await Promise.all(
      [first, second].map(async ({ id }) => (await read(admin.token, id)).title),
    );
    expect(new Set(titles).size).toBe(1);
  });
});

describe('writing from different dates at the same time', () => {
  it('always gets an answer: every write waits for the first date, so none block each other', async () => {
    const song = await publishedSong();
    const statuses: number[] = [];
    for (let round = 0; round < 5; round += 1) {
      const { admin, first, second } = await weekend();
      const destination = await createMinistry(admin.token);
      const responses = await Promise.all(
        [first, second].flatMap((event, index) => [
          save(admin.token, event.id, 1, [item(song, `item-${index}`)]),
          transfer(admin.token, event, destination.id),
          rename(admin.token, event, `Nome ${index}`),
          addDate(admin.token, event.id, { startsAt: `2027-01-0${index + 1}T13:00:00Z` }),
          publish(admin.token, event.id),
        ]),
      );
      statuses.push(...responses.map(({ status }) => status));
    }

    expect(statuses.filter((status) => status >= 500)).toEqual([]);
  });
});

describe('transferring an event with several dates', () => {
  it('takes every date and the setlist, and closes them all to who stays behind', async () => {
    const { admin, guest, ministry, first, second } = await weekend();
    const destination = await createMinistry(admin.token);
    const items = [item(await publishedSong(), 'entrada')];
    await save(admin.token, first.id, 1, items);
    await publish(admin.token, first.id);
    await api.request(`/events/${first.id}/cancel`, admin.token, { method: 'POST' });

    const response = await transfer(admin.token, second, destination.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...second, ministryId: destination.id, version: 2 });
    expect(await list(admin.token, ministry.id)).toEqual([]);
    expect((await list(admin.token, destination.id)).map(({ id }) => id)).toEqual([
      first.id,
      second.id,
    ]);
    expect((await setlist(admin.token, second.id)).published).toMatchObject({ items });
    for (const { id } of [first, second]) {
      expect((await api.request(`/events/${id}/setlist`, guest.token)).status).toBe(403);
    }
  });

  it('never leaves a date behind when one is added at the same time', async () => {
    const { admin, first, second } = await weekend();
    const destination = await createMinistry(admin.token);

    const responses = await Promise.all([
      addDate(admin.token, second.id, { startsAt: '2026-12-27T13:00:00Z' }),
      transfer(admin.token, second, destination.id),
      addDate(admin.token, first.id, { startsAt: '2027-01-03T13:00:00Z' }),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([201, 200, 201]);
    expect(await list(admin.token, destination.id)).toHaveLength(4);
  });

  it('is refused by the database for a single date', async () => {
    const { admin, second } = await weekend();
    const destination = await createMinistry(admin.token);

    await expect(
      api.database.query('UPDATE events SET ministry_id = $1, location_id = NULL WHERE id = $2', [
        destination.id,
        second.id,
      ]),
    ).rejects.toMatchObject({ constraint: 'events_series_fkey' });
  });
});
