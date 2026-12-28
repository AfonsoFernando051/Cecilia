import type { Page, PublicSong, PublicSongLists } from '@missa/api-client';
import type { CatalogSong } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

let api: Harness;
let token: string;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
  ({ token } = await account());
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

interface Fixture {
  readonly title: string;
  readonly artist?: string;
  readonly key?: string;
  readonly moments?: readonly string[];
  readonly seasons?: readonly string[];
  readonly status?: string;
}

/** Conteúdo fictício; o banco arruma o estado, porque a moderação tem testes próprios. */
async function song({ title, artist = 'Autor fictício', key = 'G', ...tags }: Fixture) {
  const response = await api.request('/songs/submissions', token, {
    body: {
      title,
      artists: [artist],
      chordPro: '[G]Letra fictícia para teste',
      originalKey: key,
      moments: tags.moments ?? [],
      seasons: tags.seasons ?? [],
      themes: ['mass'],
    },
  });
  expect(response.status).toBe(201);
  const { id } = (await response.json()) as CatalogSong;
  const status = tags.status ?? 'published';
  await api.database.query('UPDATE songs SET status = $2 WHERE id = $1', [id, status]);
  await api.database.query("UPDATE song_versions SET status = 'published' WHERE song_id = $1", [
    id,
  ]);
  return id;
}

async function list(query: string) {
  const response = await api.request(`/public-songs?${query}`);
  expect(response.status).toBe(200);
  return (await response.json()) as Page<PublicSong>;
}

describe('the song lists without an account (RF05, ADR-053)', () => {
  it('show only title, artist and key, in order of title', async () => {
    await song({ title: 'Órgão da Tarde', key: 'D', moments: ['offertory'] });
    await song({ title: 'Alvorada', moments: ['offertory', 'final'] });

    expect(await list('moment=offertory')).toEqual({
      items: [
        { title: 'Alvorada', artist: 'Autor fictício', originalKey: 'G' },
        { title: 'Órgão da Tarde', artist: 'Autor fictício', originalKey: 'D' },
      ],
      page: 1,
      pageSize: 100,
      total: 2,
    });
  });

  it('leave out what is not published', async () => {
    for (const status of ['pending', 'rejected', 'removed'])
      await song({ title: `Fora ${status}`, seasons: ['lent'], status });
    await song({ title: 'Deserto', seasons: ['lent'] });

    expect((await list('season=lent')).items.map(({ title }) => title)).toEqual(['Deserto']);
  });

  it('show once the same title by the same artist, with the key of the main song (BR58)', async () => {
    const main = await song({ title: 'Mesa Posta', key: 'A', moments: ['communion'] });
    const simple = await song({ title: 'Mesa posta', key: 'C', moments: ['communion'] });
    await song({ title: 'Mesa Posta', artist: 'Outra voz', key: 'E', moments: ['communion'] });
    await api.database.query(
      "UPDATE songs SET main_song_id = $2, version_kind = 'simplified' WHERE id = $1",
      [simple, main],
    );

    expect(await list('moment=communion')).toMatchObject({
      total: 2,
      items: [
        { title: 'Mesa Posta', artist: 'Autor fictício', originalKey: 'A' },
        { title: 'Mesa Posta', artist: 'Outra voz', originalKey: 'E' },
      ],
    });
  });

  it('say which moments and seasons have songs', async () => {
    await song({ title: 'Vigília', moments: ['entrance'], seasons: ['advent'] });
    await song({
      title: 'À espera',
      moments: ['psalm'],
      seasons: ['christmas'],
      status: 'pending',
    });

    const response = await api.request('/public-songs/lists');

    expect(response.status).toBe(200);
    const lists = (await response.json()) as PublicSongLists;
    expect(lists.moments).toContain('entrance');
    expect(lists.moments).not.toContain('psalm');
    expect(lists.seasons).toContain('advent');
    expect(lists.seasons).not.toContain('christmas');
  });

  it.each([
    '',
    'moment=dance',
    'season=summer',
    'moment=entrance&season=advent',
    'moment=entrance&query=a',
    'moment=entrance&page=x',
  ])('refuse the query "%s", which is not one list', async (query) => {
    expect((await api.request(`/public-songs?${query}`)).status).toBe(400);
  });

  it('do not open the chord sheets or the search', async () => {
    const id = await song({ title: 'Fechada', moments: ['final'] });

    expect((await api.request(`/songs/${id}`)).status).toBe(401);
    expect((await api.request('/songs')).status).toBe(401);
  });
});
