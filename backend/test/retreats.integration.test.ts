import type { OfflineManifestDto, SetlistState } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const retreat = {
  type: 'retreat',
  title: 'Retiro de exemplo',
  startsAt: '2027-01-08T19:00:00-03:00',
  endDate: '2027-01-10',
  timezone: 'America/Sao_Paulo',
  location: 'Casa de retiros (fictícia)',
};
const changes = {
  title: retreat.title,
  startsAt: retreat.startsAt,
  timezone: retreat.timezone,
  location: retreat.location,
};

async function retreatOf() {
  const context = await ministryWith('Músicos');
  const response = await api.request(
    `/ministries/${context.ministry.id}/events`,
    context.admin.token,
    { body: retreat },
  );
  expect(response.status).toBe(201);
  return { ...context, event: (await response.json()) as MinistryEvent };
}

describe('retreats', () => {
  it('keeps the end date as the same calendar day it was typed', async () => {
    const { admin, event } = await retreatOf();

    const read = await api.request(`/events/${event.id}`, admin.token);

    expect(await read.json()).toMatchObject({ type: 'retreat', endDate: '2027-01-10' });
  });

  it('keeps the end time as typed and lets a client omit it', async () => {
    const { admin, event } = await retreatOf();
    expect(event.endTime).toBeNull();
    const update = (endTime: string, version: number) =>
      api.request(`/events/${event.id}`, admin.token, {
        method: 'PATCH',
        body: { ...changes, endDate: retreat.endDate, endTime },
        headers: { 'if-match': `"${version}"` },
      });

    expect((await update('16h', 1)).status).toBe(400);
    expect(await (await update('16:30', 1)).json()).toMatchObject({ endTime: '16:30' });
    const read = await api.request(`/events/${event.id}`, admin.token);
    expect(await read.json()).toMatchObject({ endTime: '16:30' });
  });

  it('changes the end date and refuses one before the start', async () => {
    const { admin, event } = await retreatOf();
    const update = (endDate: string | null) =>
      api.request(`/events/${event.id}`, admin.token, {
        method: 'PATCH',
        body: { ...changes, endDate },
        headers: { 'if-match': '"1"' },
      });

    const refused = await update('2027-01-07');
    expect(refused.status).toBe(400);
    expect(await errorMessage(refused)).toBe('end-before-start');

    expect(await (await update('2027-01-11')).json()).toMatchObject({ endDate: '2027-01-11' });
  });

  it.each([{ endDate: null }, { endDate: '10/01/2027' }, { type: 'mass' }])(
    'refuses to create with %o',
    async (change) => {
      const { admin, ministry } = await ministryWith('Músicos');

      const response = await api.request(`/ministries/${ministry.id}/events`, admin.token, {
        body: { ...retreat, ...change },
      });

      expect(response.status).toBe(400);
    },
  );

  it('publishes several songs in one moment and delivers the name for offline use', async () => {
    const { admin, event } = await retreatOf();
    const song = await publishedSong();
    const adoration = (itemKey: string) => ({
      ...item(song, itemKey),
      moment: null,
      momentName: '  Adoração ',
      referenceUrl: null,
    });

    const saved = await save(admin.token, event.id, 1, [adoration('a'), adoration('b')]);
    expect(saved.status).toBe(200);
    expect((await publish(admin.token, event.id)).status).toBe(200);

    const state = (await (
      await api.request(`/events/${event.id}/setlist`, admin.token)
    ).json()) as SetlistState;
    const { manifest } = (await (
      await api.request(`/events/${event.id}/offline-manifest`, admin.token)
    ).json()) as { manifest: OfflineManifestDto };

    for (const items of [state.draft.items, state.published?.items ?? [], manifest.items]) {
      expect(items.map((found) => found.momentName)).toEqual(['Adoração', 'Adoração']);
    }
  });

  it('refuses a free moment name in a mass', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const mass = await createEvent(admin.token, ministry.id);
    const song = await publishedSong();

    const response = await save(admin.token, mass.id, 1, [
      { ...item(song, 'a'), moment: null, momentName: 'Adoração' },
    ]);

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe('moment-name-not-allowed');
  });
});
