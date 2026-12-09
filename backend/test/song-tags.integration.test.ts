/** Momentos e tempos de uma música corrigidos pela moderação (BR21). */
import type { ModerationQueue, Page, SongDetail } from '@missa/api-client';
import type { CatalogSong } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);
const { publishedSong, moderator } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const tags = { moments: ['communion'], seasons: ['lent'] };

const setTags = (token: string, songId: string, body: Record<string, unknown> = tags) =>
  api.request(`/moderation/songs/${songId}/tags`, token, { method: 'PUT', body });

const tagsOf = async (token: string, songId: string) =>
  ((await (await api.request(`/songs/${songId}`, token)).json()) as SongDetail).song.tags;

const history = async (token: string, songId: string) => {
  const queue = (await (await api.request('/moderation/queue', token)).json()) as ModerationQueue;
  return queue.history.filter((entry) => entry.songId === songId);
};

describe('moments and seasons of a song', () => {
  it('changes a published song for everyone and records who did it', async () => {
    const song = await publishedSong();
    const reader = await account();

    expect((await setTags(song.judge.token, song.songId)).status).toBe(204);

    expect(await tagsOf(reader.token, song.songId)).toMatchObject(tags);
    const found = await api.request('/songs?season=lent&moment=communion', reader.token);
    const page = (await found.json()) as Page<CatalogSong>;
    expect(page.items.map((each) => each.id)).toContain(song.songId);
    expect((await history(song.judge.token, song.songId))[0]).toMatchObject({
      action: 'tags-changed',
      note: 'Momentos indicados: Comunhão · Tempos litúrgicos indicados: Quaresma',
    });
  });

  it('lets only moderators change them', async () => {
    const song = await publishedSong();
    const reader = await account();

    expect((await setTags(reader.token, song.songId)).status).toBe(403);
    expect(await tagsOf(reader.token, song.songId)).toMatchObject({ moments: ['entrance'] });
  });

  it.each([
    { moments: ['intervalo'], seasons: [] },
    { moments: [], seasons: ['summer'] },
    { moments: [] },
    { ...tags, celebrations: ['Inventada'] },
  ])('refuses %o', async (wrong) => {
    const song = await publishedSong();

    expect((await setTags(song.judge.token, song.songId, wrong)).status).toBe(400);
  });

  it('refuses a song that was taken down or does not exist', async () => {
    const song = await publishedSong();
    await api.request(`/moderation/songs/${song.songId}/take-down`, song.judge.token, {
      body: { reason: 'Direitos' },
    });
    const judge = await moderator();

    expect((await setTags(judge.token, song.songId)).status).toBe(409);
    expect((await setTags(judge.token, '00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });
});
