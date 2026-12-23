/** Toda música da biblioteca vem com transposição, cópia offline e PDF (BR05, ADR-036). */
import type { OfflineManifestDto } from '@missa/api-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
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

const DAY_MS = 24 * 60 * 60 * 1000;

async function publishedEvent(keys: readonly string[]) {
  const context = await ministryWith('Músicos');
  const event = await createEvent(context.admin.token, context.ministry.id);
  const songs = [];
  for (let index = 0; index < keys.length; index += 1) songs.push(await publishedSong());
  const items = songs.map((song, index) => item(song, `k${index}`, keys[index]));
  expect((await save(context.admin.token, event.id, 1, items)).status).toBe(200);
  expect((await publish(context.admin.token, event.id)).status).toBe(200);
  return { ...context, event, songs };
}

describe('a song approved into the library', () => {
  it('can be used in a setlist in any key', async () => {
    const context = await ministryWith('Músicos');
    const event = await createEvent(context.admin.token, context.ministry.id);
    const song = await publishedSong();

    const response = await save(context.admin.token, event.id, 1, [item(song, 'k1', 'A')]);

    expect(response.status).toBe(200);
  });

  it('is delivered for reading and for the copy kept on the device, valid for 7 days', async () => {
    const { guest, event, songs } = await publishedEvent(['G', 'A']);
    const ask = async (query = '') => {
      const response = await api.request(
        `/events/${event.id}/offline-manifest${query}`,
        guest.token,
      );
      expect(response.status).toBe(200);
      return ((await response.json()) as { manifest: OfflineManifestDto }).manifest;
    };
    const before = Date.now();

    const reading = await ask();
    // Versões anteriores do app ainda pedem `?purpose=download`.
    const download = await ask('?purpose=download');

    const versions = songs.map((song) => song.versionId);
    expect(reading.items.map((entry) => entry.songVersionId)).toEqual(versions);
    expect(download.items.map((entry) => entry.songVersionId)).toEqual(versions);
    expect(new Date(download.validUntil).getTime()).toBeGreaterThanOrEqual(before + 7 * DAY_MS);
    expect(new Date(download.validUntil).getTime()).toBeLessThanOrEqual(Date.now() + 7 * DAY_MS);
  });

  it('refuses a purpose that does not exist', async () => {
    const { guest, event } = await publishedEvent(['G']);

    const response = await api.request(
      `/events/${event.id}/offline-manifest?purpose=copy`,
      guest.token,
    );

    expect(response.status).toBe(400);
  });
});
