import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createHttpPublicSongsApi } from './public-songs';

const page = (items: unknown[]) => ({ items, page: 1, pageSize: 100, total: items.length });
const song = { title: 'Vigília', artist: 'Autor fictício', originalKey: 'G' };

const apiOf = (server: ReturnType<typeof fakeServer>) =>
  createHttpPublicSongsApi({ baseUrl: BASE_URL, fetch: server.fetch });

describe('the public song lists', () => {
  it('ask for one moment or one season, a page at a time, without credentials', async () => {
    const server = fakeServer({
      'GET /public-songs?moment=entrance&page=1': { status: 200, body: page([song]) },
      'GET /public-songs?season=lent&page=2': { status: 200, body: page([]) },
    });

    expect(await apiOf(server).songs({ moment: 'entrance' }, 1)).toEqual(page([song]));
    expect((await apiOf(server).songs({ season: 'lent' }, 2)).items).toEqual([]);
    expect(server.calls.map(({ credentials }) => credentials)).toEqual(['omit', 'omit']);
  });

  it('keep only title, artist and key, whatever the server sends', async () => {
    const server = fakeServer({
      'GET /public-songs?moment=entrance&page=1': {
        status: 200,
        body: page([{ ...song, chordPro: '[G]Letra fictícia' }]),
      },
    });

    expect((await apiOf(server).songs({ moment: 'entrance' }, 1)).items).toEqual([song]);
  });

  it('say which moments and seasons have songs', async () => {
    const lists = { moments: ['entrance'], seasons: ['lent'] };
    const server = fakeServer({ 'GET /public-songs/lists': { status: 200, body: lists } });

    expect(await apiOf(server).lists()).toEqual(lists);
  });

  it('fail with the error of the server', async () => {
    const server = fakeServer({ 'GET /public-songs/lists': { status: 503 } });

    await expect(apiOf(server).lists()).rejects.toMatchObject({ kind: 'server' });
  });
});
