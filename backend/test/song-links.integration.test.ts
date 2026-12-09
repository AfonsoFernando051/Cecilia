import type { ModerationQueue, OfflineManifestDto, SongDetail } from '@missa/api-client';
import type { CatalogSong } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);
const { publishedSong, moderator, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const links = {
  youtube: 'https://youtu.be/abcDEF12_-3',
  spotify: 'https://open.spotify.com/track/0123456789abcdefABCDEF',
};
const NONE = { youtube: null, spotify: null };

const submit = (token: string, extra: object) =>
  api.request('/songs/submissions', token, {
    body: {
      title: 'Canção com gravação',
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: [],
      ...extra,
    },
  });

const songOf = async (token: string, songId: string) =>
  ((await (await api.request(`/songs/${songId}`, token)).json()) as SongDetail).song;

const setLinks = (token: string, songId: string, body: Record<string, unknown>) =>
  api.request(`/moderation/songs/${songId}/links`, token, { method: 'PUT', body });

const history = async (token: string, songId: string) => {
  const queue = (await (await api.request('/moderation/queue', token)).json()) as ModerationQueue;
  return queue.history.filter((entry) => entry.songId === songId);
};

describe('links of a song', () => {
  it('keeps the links sent with a new song', async () => {
    const author = await account();

    const response = await submit(author.token, { links });

    expect(response.status).toBe(201);
    const created = (await response.json()) as CatalogSong;
    expect(created.links).toEqual(links);
    expect((await songOf(author.token, created.id)).links).toEqual(links);
  });

  it('accepts a submission without them', async () => {
    const author = await account();

    const created = (await (await submit(author.token, {})).json()) as CatalogSong;

    expect(created.links).toEqual(NONE);
  });

  it.each([
    [{ youtube: links.spotify }, 'invalid-youtube-link'],
    [{ youtube: 'http://youtu.be/abcDEF12_-3' }, 'invalid-youtube-link'],
    [{ spotify: 'https://open.spotify.com/album/0123456789abcdefABCDEF' }, 'invalid-spotify-link'],
  ])('refuses a submission with %o', async (wrong, code) => {
    const author = await account();

    const response = await submit(author.token, { links: wrong });

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe(code);
  });

  it('lets only moderators change them, not even the author', async () => {
    const author = await account();
    const created = (await (await submit(author.token, { links })).json()) as CatalogSong;

    expect((await setLinks(author.token, created.id, NONE)).status).toBe(403);
    expect((await songOf(author.token, created.id)).links).toEqual(links);
  });

  it('changes a published song for everyone and records who did it', async () => {
    const song = await publishedSong();
    const reader = await account();

    expect((await setLinks(song.judge.token, song.songId, links)).status).toBe(204);

    expect((await songOf(reader.token, song.songId)).links).toEqual(links);
    expect((await history(song.judge.token, song.songId))[0]).toMatchObject({
      action: 'links-changed',
      note: `YouTube: ${links.youtube} · Spotify: ${links.spotify}`,
    });
  });

  it('records nothing when they stay the same, and refuses a wrong one', async () => {
    const song = await publishedSong();
    const before = await history(song.judge.token, song.songId);

    expect((await setLinks(song.judge.token, song.songId, NONE)).status).toBe(204);
    const wrong = await setLinks(song.judge.token, song.songId, { ...NONE, spotify: 'x' });

    expect(wrong.status).toBe(400);
    expect(await history(song.judge.token, song.songId)).toEqual(before);
  });

  it('refuses a song that was taken down or does not exist', async () => {
    const song = await publishedSong();
    await api.request(`/moderation/songs/${song.songId}/take-down`, song.judge.token, {
      body: { reason: 'Direitos' },
    });
    const judge = await moderator();

    expect((await setLinks(judge.token, song.songId, links)).status).toBe(409);
    expect(
      (await setLinks(judge.token, '00000000-0000-4000-8000-000000000000', links)).status,
    ).toBe(404);
  });

  it('delivers them with the published setlist', async () => {
    const { admin, guest, ministry } = await ministryWith('Músicos');
    const event = await createEvent(admin.token, ministry.id);
    const song = await publishedSong();
    await setLinks(song.judge.token, song.songId, links);
    await save(admin.token, event.id, 1, [item(song, 'a')]);
    await publish(admin.token, event.id);

    const response = await api.request(`/events/${event.id}/offline-manifest`, guest.token);

    const body = (await response.json()) as { manifest: OfflineManifestDto };
    expect(body.manifest.items.map((entry) => entry.links)).toEqual([links]);
  });
});
