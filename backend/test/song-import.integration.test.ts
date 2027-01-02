import { afterEach, describe, expect, it, vi } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

const ROUTE = '/song-imports';
const VIDEO_ROUTE = '/song-imports/video-texts';
const url = 'https://www.youtube.com/watch?v=abcDEF12_-3';
const snippet = { title: 'Canção', channelTitle: 'Canal', description: 'LETRA E CIFRA' };
const song = {
  title: 'Canção Importada',
  artists: ['Autor Exemplo'],
  chordPro: '[G]Luz',
  originalKey: 'G',
  moments: [],
};

let api: Harness;
const { account } = ministryFixtures(() => api);
const realFetch = globalThis.fetch;

async function startWith(linkSearch: { youtubeApiKey?: string } = {}) {
  api = await startHarness({ linkSearch });
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const asked = new URL(input instanceof Request ? input.url : String(input));
    return asked.hostname === 'www.googleapis.com'
      ? Response.json({ items: [{ snippet }] })
      : realFetch(input, init);
  });
}

async function accountWith(role: 'is_moderator' | 'is_admin') {
  const found = await account();
  await api.database.query(`UPDATE users SET ${role} = true WHERE id = $1`, [found.userId]);
  return found;
}

const importSong = (token: string | undefined, publish = true, body: object = song) =>
  api.request(ROUTE, token, { body: { song: body, publish } });
const songCount = async () =>
  (await api.database.query<{ count: number }>('SELECT count(*)::int AS count FROM songs')).rows[0]
    ?.count;

afterEach(async () => {
  vi.unstubAllGlobals();
  await api?.stop();
});

describe('importing songs', () => {
  it('is refused to who neither moderates nor administers', async () => {
    await startWith({ youtubeApiKey: 'yt-test-key' });
    const before = await songCount();
    const { token } = await account();

    expect((await importSong(undefined)).status).toBe(401);
    expect((await importSong(token)).status).toBe(403);
    expect((await api.request(VIDEO_ROUTE, token, { body: { url } })).status).toBe(403);
    expect(await songCount()).toBe(before);
  });

  it.each(['is_moderator', 'is_admin'] as const)(
    'publishes at once for %s, with a record of who did it',
    async (role) => {
      await startWith();
      const { token, userId } = await accountWith(role);

      const answer = await importSong(token);
      expect(answer.status).toBe(201);
      const { songId, status } = (await answer.json()) as { songId: string; status: string };
      expect(status).toBe('published');
      const { rows } = await api.database.query<{ status: string }>(
        'SELECT status FROM songs WHERE id = $1',
        [songId],
      );
      expect(rows).toEqual([{ status: 'published' }]);
      const audit = await api.database.query<{ actor_id: string; action: string }>(
        'SELECT actor_id, action FROM audit_events WHERE song_id = $1',
        [songId],
      );
      expect(audit.rows).toContainEqual({ actor_id: userId, action: 'version-approved' });
    },
  );

  it('does not open the rest of moderation to an administrator', async () => {
    await startWith();
    const { token } = await accountWith('is_admin');
    expect((await importSong(token, false)).status).toBe(201);
    expect((await api.request('/moderation/queue', token)).status).toBe(403);
  });

  it('refuses a repeated song, published or waiting, and accepts another version', async () => {
    await startWith();
    const { token } = await accountWith('is_moderator');
    const first = (await (await importSong(token)).json()) as { songId: string };
    const waiting = { ...song, title: 'Outra Canção' };
    await importSong(token, false, waiting);

    const published = await importSong(token, true, { ...song, title: 'cancao importada' });
    expect(published.status).toBe(409);
    expect(await published.json()).toMatchObject({ message: 'song-already-published' });
    const queued = await importSong(token, true, waiting);
    expect(await queued.json()).toMatchObject({ message: 'song-already-queued' });
    const versionOf = { songId: first.songId, kind: 'simplified' };
    expect((await importSong(token, true, { ...song, versionOf })).status).toBe(201);
  });

  it('lets in only one of two equal imports at the same time', async () => {
    await startWith();
    const { token } = await accountWith('is_moderator');
    const answers = await Promise.all([importSong(token), importSong(token)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it('leaves nothing behind when the version it points to does not exist', async () => {
    await startWith();
    const { token } = await accountWith('is_moderator');
    const before = await songCount();
    const versionOf = { songId: '00000000-0000-4000-8000-000000000000', kind: 'complete' };
    expect((await importSong(token, true, { ...song, versionOf })).ok).toBe(false);
    expect(await songCount()).toBe(before);
  });
});

describe('the text of a video', () => {
  it('comes from the service to who may import', async () => {
    await startWith({ youtubeApiKey: 'yt-test-key' });
    const { token } = await accountWith('is_admin');
    const answer = await api.request(VIDEO_ROUTE, token, { body: { url } });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual(snippet);
  });

  it('explains a wrong address and a server without the key', async () => {
    await startWith();
    const { token } = await accountWith('is_moderator');
    const wrong = await api.request(VIDEO_ROUTE, token, { body: { url: 'https://example.com' } });
    expect(wrong.status).toBe(400);
    const missing = await api.request(VIDEO_ROUTE, token, { body: { url } });
    expect(missing.status).toBe(409);
    expect(await missing.json()).toMatchObject({ message: 'video-import-unavailable' });
  });
});
