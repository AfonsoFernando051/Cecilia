import type { OfflineManifestDto, SetlistState } from '@missa/api-client';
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

const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
const SPOTIFY = 'https://open.spotify.com/track/0123456789abcdefABCDEF';

async function setup() {
  const context = await ministryWith('Músicos');
  const event = await createEvent(context.admin.token, context.ministry.id);
  const song = await publishedSong();
  return { ...context, event, song };
}

const read = async (token: string, eventId: string) =>
  (await (await api.request(`/events/${eventId}/setlist`, token)).json()) as SetlistState;

const packaged = async (token: string, eventId: string) => {
  const response = await api.request(`/events/${eventId}/offline-manifest`, token);
  const body = (await response.json()) as { manifest: OfflineManifestDto };
  return body.manifest.items.map((entry) => entry.referenceUrl);
};

describe('reference links of a setlist', () => {
  it('keeps a link per occurrence and delivers it with the publication only', async () => {
    const { admin, guest, event, song } = await setup();
    const items = [
      { ...item(song, 'a'), referenceUrl: YOUTUBE },
      { ...item(song, 'b'), referenceUrl: SPOTIFY },
      item(song, 'c'),
    ];

    expect((await save(admin.token, event.id, 1, items)).status).toBe(200);
    expect((await read(admin.token, event.id)).draft.items).toEqual(items);
    expect((await publish(admin.token, event.id)).status).toBe(200);
    expect(await packaged(guest.token, event.id)).toEqual([YOUTUBE, SPOTIFY, null]);

    expect((await save(admin.token, event.id, 2, [item(song, 'a')])).status).toBe(200);
    expect((await read(guest.token, event.id)).published?.items).toEqual(items);
    expect(await packaged(guest.token, event.id)).toEqual([YOUTUBE, SPOTIFY, null]);
  });

  it('accepts items without the field, as older clients send them', async () => {
    const { admin, event, song } = await setup();
    // `undefined` não é enviado no JSON: o pedido fica como o de um cliente antigo.
    const old = { ...item(song, 'a'), referenceUrl: undefined };

    expect((await save(admin.token, event.id, 1, [old])).status).toBe(200);

    expect((await read(admin.token, event.id)).draft.items[0]?.referenceUrl).toBeNull();
  });

  it.each([
    'http://youtu.be/abcDEF12_-3',
    'https://example.test/watch?v=abcDEF12_-3',
    'https://www.youtube.com/playlist?list=PL123',
    'https://open.spotify.com/album/0123456789abcdefABCDEF',
    '',
  ])('refuses the link %j', async (referenceUrl) => {
    const { admin, event, song } = await setup();

    const response = await save(admin.token, event.id, 1, [{ ...item(song, 'a'), referenceUrl }]);

    expect(response.status).toBe(400);
    expect((await read(admin.token, event.id)).draft.items).toEqual([]);
  });

  it('names the problem of a link from another service', async () => {
    const { admin, event, song } = await setup();
    const wrong = { ...item(song, 'a'), referenceUrl: 'https://example.test/video' };

    expect(await errorMessage(await save(admin.token, event.id, 1, [wrong]))).toBe(
      'invalid-reference',
    );
  });

  it('lets only people who manage setlists add a link', async () => {
    const { guest, event, song } = await setup();
    const linked = { ...item(song, 'a'), referenceUrl: YOUTUBE };

    expect((await save(guest.token, event.id, 1, [linked])).status).toBe(403);
  });
});
