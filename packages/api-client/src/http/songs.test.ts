import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpSongsApi } from './songs';

const tags = {
  moments: ['entrance'],
  seasons: ['advent'],
  themes: ['adoration'],
  genres: [],
  celebrations: [],
};
const song = {
  id: 's1',
  title: 'Caminho de Vigília',
  artist: 'Autor fictício',
  artists: [{ id: 'a1', name: 'Autor fictício' }],
  status: 'published',
  tags,
  links: { youtube: null, spotify: null },
};
const version = {
  id: 'v1',
  songId: 's1',
  revision: 1,
  chordPro: '{title: Caminho}\n[G]Luz',
  originalKey: 'G',
  createdAt: '2026-11-01T12:00:00.000Z',
  status: 'published',
};
const detail = {
  song: { ...song, submittedBy: 'u1' },
  versions: [version],
  latest: version,
  proposed: null,
  rejected: null,
  canPropose: true,
  reportedByMe: false,
  otherVersions: [],
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpSongsApi(send) };
}

describe('songs over HTTP', () => {
  it('searches with every filter, encoded', async () => {
    const page = { items: [song], page: 2, pageSize: 5, total: 7 };
    const { api, server } = setup({
      'GET /songs?query=ora%C3%A7%C3%A3o%20%26%20luz&moment=entrance&season=advent&theme=our_lady&page=2&pageSize=5':
        { status: 200, body: page },
    });

    await expect(
      api.search({
        query: 'oração & luz',
        moment: 'entrance',
        season: 'advent',
        theme: 'our_lady',
        page: 2,
        pageSize: 5,
      }),
    ).resolves.toEqual(page);
    expect(server.calls).toHaveLength(1);
  });

  it('leaves out the filters that were not chosen', async () => {
    const { api, server } = setup({
      'GET /songs?query=&page=1&pageSize=20': {
        status: 200,
        body: { items: [], page: 1, pageSize: 20, total: 0 },
      },
    });

    await api.search({ query: '', page: 1, pageSize: 20 });

    expect(server.routes()).toEqual(['GET /songs?query=&page=1&pageSize=20']);
  });

  it('searches the songs of one artist by its id', async () => {
    const page = { items: [song], page: 1, pageSize: 20, total: 1 };
    const { api, server } = setup({
      'GET /songs?query=&artistId=a%2F1&page=1&pageSize=20': { status: 200, body: page },
    });

    await expect(
      api.search({ query: '', artistId: 'a/1', page: 1, pageSize: 20 }),
    ).resolves.toEqual(page);
    expect(server.calls).toHaveLength(1);
  });

  it('reads the artists of a song, and none in answers and copies from before', async () => {
    const { api } = setup({
      'GET /songs?query=&page=1&pageSize=20': {
        status: 200,
        body: {
          items: [song, { ...song, id: 's2', artists: undefined }],
          page: 1,
          pageSize: 20,
          total: 2,
        },
      },
    });

    const { items } = await api.search({ query: '', page: 1, pageSize: 20 });

    expect(items[0]?.artists).toEqual([{ id: 'a1', name: 'Autor fictício' }]);
    expect(items[1]?.artists).toEqual([]);
  });

  it('reads one artist by id', async () => {
    const artist = { id: 'a/1', name: 'Ágape', songCount: 3 };
    const { api } = setup({ 'GET /artists/a%2F1': { status: 200, body: artist } });

    await expect(api.artist('a/1')).resolves.toEqual(artist);
  });

  it('lists the artists that match a name, with their number of songs', async () => {
    const page = {
      items: [{ id: 'a1', name: 'Ágape Fictício', songCount: 3 }],
      page: 1,
      pageSize: 20,
      total: 1,
    };
    const { api, server } = setup({
      'GET /artists?query=%C3%A1gape%20%26&page=1&pageSize=20': { status: 200, body: page },
    });

    await expect(api.artists({ query: 'ágape &', page: 1, pageSize: 20 })).resolves.toEqual(page);
    expect(server.calls).toHaveLength(1);
  });

  it.each([
    ['a name that is not text', { id: 'a1', name: 7, songCount: 1 }],
    ['no id', { name: 'Coro', songCount: 1 }],
    ['a count that is not a number', { id: 'a1', name: 'Coro', songCount: 'muitas' }],
  ])('refuses an artist with %s', async (_, item) => {
    const { api } = setup({
      'GET /artists?query=&page=1&pageSize=20': {
        status: 200,
        body: { items: [item], page: 1, pageSize: 20, total: 1 },
      },
    });

    await expect(api.artists({ query: '', page: 1, pageSize: 20 })).rejects.toMatchObject({
      message: 'unexpected_response',
    });
  });

  it('reads a song with its versions and a version by itself', async () => {
    const { api } = setup({
      'GET /songs/s1': { status: 200, body: detail },
      'GET /songs/s1/versions/v1': { status: 200, body: version },
    });

    await expect(api.get('s1')).resolves.toEqual(detail);
    await expect(api.getVersion('s1', 'v1')).resolves.toEqual(version);
  });

  it('reads of which song it is a version, and the other versions (BR58)', async () => {
    const versionOf = { kind: 'simplified', main: { id: 's0', title: 'Luz', artist: 'Autor' } };
    const otherVersions = [
      {
        songId: 's0',
        title: 'Luz',
        artist: 'Autor',
        principal: true,
        kind: 'complete',
        originalKey: 'G',
      },
    ];
    const { api } = setup({
      'GET /songs/s1': {
        status: 200,
        body: { ...detail, song: { ...detail.song, versionOf }, otherVersions },
      },
      'GET /songs/s2': {
        status: 200,
        body: {
          ...detail,
          song: { ...detail.song, versionOf: { kind: 'riff', main: null } },
          otherVersions: undefined,
        },
      },
    });

    const found = await api.get('s1');
    expect(found.song.versionOf).toEqual(versionOf);
    expect(found.otherVersions).toEqual(otherVersions);
    // Um servidor anterior às versões não manda a lista.
    const older = await api.get('s2');
    expect(older.song.versionOf).toEqual({ kind: 'riff', main: null });
    expect(older.otherVersions).toEqual([]);
  });

  it('sends of which song the new one is a version', async () => {
    const { api, server } = setup({
      'POST /songs/submissions': { status: 201, body: { ...song, status: 'pending' } },
    });

    await api.submit({
      title: 'Nova',
      artists: ['Autor'],
      chordPro: '[G]Luz',
      originalKey: 'G',
      moments: [],
      versionOf: { songId: 's0', kind: 'riff' },
    });

    expect(server.calls[0]?.body).toMatchObject({ versionOf: { songId: 's0', kind: 'riff' } });
  });

  it('keeps the proposal and the refusal that the API shows to the author', async () => {
    const proposed = { ...version, id: 'v2', revision: 2, status: 'pending' };
    const rejected = {
      ...version,
      id: 'v3',
      revision: 3,
      status: 'rejected',
      rejectionReason: 'Sem autorização',
    };
    const { api } = setup({
      'GET /songs/s1': { status: 200, body: { ...detail, proposed, rejected } },
    });

    await expect(api.get('s1')).resolves.toMatchObject({ proposed, rejected });
  });

  it('submits a song sending only its fields', async () => {
    const { api, server } = setup({
      'POST /songs/submissions': { status: 201, body: { ...song, status: 'pending' } },
    });
    const input = {
      title: 'Nova',
      artists: ['Autor', 'Coro'],
      chordPro: '[G]Luz',
      originalKey: 'G',
      moments: ['entrance'] as const,
      seasons: ['advent'] as const,
      themes: ['animation'] as const,
      extra: 'sobra',
    };

    await expect(api.submit(input)).resolves.toMatchObject({ status: 'pending' });

    expect(server.calls[0]?.body).toEqual({
      title: 'Nova',
      artists: ['Autor', 'Coro'],
      chordPro: '[G]Luz',
      originalKey: 'G',
      moments: ['entrance'],
      seasons: ['advent'],
      themes: ['animation'],
      genres: [],
      links: { youtube: null, spotify: null },
    });
  });

  it('submits no category when none was chosen', async () => {
    const { api, server } = setup({
      'POST /songs/submissions': { status: 201, body: { ...song, status: 'pending' } },
    });

    await api.submit({
      title: 'Nova',
      artists: ['Autor'],
      chordPro: '[G]Luz',
      originalKey: 'G',
      moments: [],
    });

    expect(server.calls[0]?.body).toMatchObject({ themes: [] });
  });

  it('reads the categories of a song, and none in answers and copies from before', async () => {
    const { api } = setup({
      'GET /songs/s1': { status: 200, body: detail },
      'GET /songs/s2': {
        status: 200,
        body: {
          ...detail,
          song: { ...song, tags: { moments: [], seasons: [], celebrations: [] } },
        },
      },
    });

    expect((await api.get('s1')).song.tags.themes).toEqual(['adoration']);
    expect((await api.get('s2')).song.tags.themes).toEqual([]);
  });

  it('searches and reads the genres, and none in answers and copies from before (BR83)', async () => {
    const page = { page: 1, pageSize: 5, total: 2 };
    const rock = { ...song, tags: { ...tags, themes: ['fellowship'], genres: ['rock'] } };
    const { api } = setup({
      'GET /songs?query=&theme=fellowship&genre=rock&page=1&pageSize=5': {
        status: 200,
        body: { ...page, items: [rock, { ...song, tags: { ...tags, genres: undefined } }] },
      },
    });

    const found = await api.search({
      query: '',
      theme: 'fellowship',
      genre: 'rock',
      page: 1,
      pageSize: 5,
    });
    expect(found.items.map((item) => item.tags.genres)).toEqual([['rock'], []]);
  });

  it('reads where the song can be heard, and nothing in answers from before', async () => {
    const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };
    const old = { ...song, links: undefined };
    const { api } = setup({
      'GET /songs/s1': { status: 200, body: { ...detail, song: { ...song, links } } },
      'GET /songs/s2': { status: 200, body: { ...detail, song: old } },
    });

    await expect(api.get('s1')).resolves.toMatchObject({ song: { links } });
    await expect(api.get('s2')).resolves.toMatchObject({
      song: { links: { youtube: null, spotify: null } },
    });
  });

  it('proposes a version and reports a song', async () => {
    const { api, server } = setup({
      'POST /songs/s1/versions': { status: 201, body: { ...version, status: 'pending' } },
      'POST /songs/s1/reports': { status: 204 },
    });

    await expect(
      api.proposeVersion('s1', { chordPro: '[A]Luz', originalKey: 'A', extra: 'x' } as never),
    ).resolves.toMatchObject({ status: 'pending' });
    await expect(api.report('s1', 'Letra errada')).resolves.toBeUndefined();

    expect(server.calls.map((call) => call.body)).toEqual([
      { chordPro: '[A]Luz', originalKey: 'A' },
      { reason: 'Letra errada' },
    ]);
  });

  it('sends the links proposed with a version and reads them back', async () => {
    const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };
    const { api, server } = setup({
      'POST /songs/s1/versions': {
        status: 201,
        body: { ...version, status: 'pending', proposedLinks: links },
      },
    });

    await expect(
      api.proposeVersion('s1', { chordPro: '[A]Luz', originalKey: 'A', links }),
    ).resolves.toMatchObject({ proposedLinks: links });

    expect(server.calls.map((call) => call.body)).toEqual([
      { chordPro: '[A]Luz', originalKey: 'A', links },
    ]);
  });

  it('sends the tags proposed with a version and reads them back', async () => {
    const tags = { moments: ['communion'], seasons: ['advent'], themes: ['mass'] } as const;
    const { api, server } = setup({
      'POST /songs/s1/versions': {
        status: 201,
        body: { ...version, status: 'pending', proposedTags: tags },
      },
      'GET /songs/s1/versions/v1': { status: 200, body: version },
    });

    await expect(
      api.proposeVersion('s1', { chordPro: '[A]Luz', originalKey: 'A', tags }),
    ).resolves.toMatchObject({ proposedTags: tags });
    expect(await api.getVersion('s1', 'v1')).not.toHaveProperty('proposedTags');

    expect(server.calls[0]?.body).toEqual({ chordPro: '[A]Luz', originalKey: 'A', tags });
  });

  it('refuses a proposed tag the app does not know', async () => {
    const { api } = setup({
      'POST /songs/s1/versions': {
        status: 201,
        body: {
          ...version,
          status: 'pending',
          proposedTags: { moments: ['nope'], seasons: [], themes: [] },
        },
      },
    });

    await expect(
      api.proposeVersion('s1', { chordPro: '[A]Luz', originalKey: 'A' }),
    ).rejects.toThrow();
  });

  it.each([
    [404, 'not_found', 'Not Found'],
    [403, 'forbidden', 'Forbidden'],
    [409, 'conflict', 'already-reported'],
  ])('turns status %i into the %s error with the code of the API', async (status, kind, code) => {
    const { api } = setup({ 'POST /songs/s1/reports': { status, body: { message: code } } });

    await expect(api.report('s1', 'x')).rejects.toMatchObject({ kind, message: code });
  });

  it.each([
    ['a status that does not exist', { ...song, status: 'archived' }],
    [
      'tags that are not lists',
      { ...song, tags: { moments: 'entrance', seasons: [], celebrations: [] } },
    ],
    ['an unknown moment', { ...song, tags: { ...tags, moments: ['dance'] } }],
    ['an unknown category', { ...song, tags: { ...tags, themes: ['sertanejo'] } }],
  ])('refuses a song with %s', async (_, body) => {
    const { api } = setup({
      'GET /songs?query=&page=1&pageSize=20': {
        status: 200,
        body: { items: [body], page: 1, pageSize: 20, total: 1 },
      },
    });

    await expect(api.search({ query: '', page: 1, pageSize: 20 })).rejects.toMatchObject({
      message: 'unexpected_response',
    });
  });
});

describe('the published version in a search result', () => {
  const route = 'GET /songs?query=&page=1&pageSize=5';
  const search = (item: object) =>
    setup({
      [route]: { status: 200, body: { items: [item], page: 1, pageSize: 5, total: 1 } },
    }).api.search({ query: '', page: 1, pageSize: 5 });

  it('reads the original key and the revision', async () => {
    const found = await search({ ...song, current: { originalKey: 'G', revision: 2 } });

    expect(found.items[0]?.current).toEqual({ originalKey: 'G', revision: 2 });
  });

  it('accepts a server that does not send it', async () => {
    const found = await search(song);

    expect(found.items[0]).not.toHaveProperty('current');
  });
});
