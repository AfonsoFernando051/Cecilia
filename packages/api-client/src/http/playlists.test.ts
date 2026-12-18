import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpPlaylistsApi } from './playlists';

const song = {
  songId: 's1',
  songVersionId: 'v1',
  title: 'Canto (fictício)',
  artist: 'Artista',
  originalKey: 'G',
};
const playlist = { id: 'p1', name: 'Ensaio', revision: 2, songs: [song] };
const summary = {
  id: 'p1',
  name: 'Ensaio',
  revision: 2,
  songCount: 1,
  updatedAt: '2026-12-14T12:00:00.000Z',
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpPlaylistsApi(send) };
}

describe('playlists over HTTP', () => {
  it('lists the playlists of the account', async () => {
    const { api } = setup({ 'GET /playlists': { status: 200, body: [summary] } });

    await expect(api.list()).resolves.toEqual([summary]);
  });

  it('reads one playlist with its songs in order', async () => {
    const { api } = setup({ 'GET /playlists/p1': { status: 200, body: playlist } });

    await expect(api.get('p1')).resolves.toEqual(playlist);
  });

  it('creates a playlist with a name only', async () => {
    const { api, server } = setup({
      'POST /playlists': { status: 201, body: { ...playlist, songs: [] } },
    });

    await expect(api.create({ name: 'Ensaio' })).resolves.toMatchObject({ id: 'p1', songs: [] });

    expect(server.calls[0]?.body).toEqual({ name: 'Ensaio' });
  });

  it('saves the name, the songs and the revision that was opened', async () => {
    const { api, server } = setup({ 'PUT /playlists/p1': { status: 200, body: playlist } });

    await expect(
      api.save('p1', { name: 'Ensaio', songIds: ['s1', 's2'], revision: 1 }),
    ).resolves.toEqual(playlist);

    expect(server.calls[0]?.body).toEqual({ name: 'Ensaio', songIds: ['s1', 's2'], revision: 1 });
  });

  it('reports a playlist that changed meanwhile as a conflict', async () => {
    const { api } = setup({
      'PUT /playlists/p1': { status: 409, body: { message: 'stale-playlist' } },
    });

    await expect(api.save('p1', { name: 'A', songIds: [], revision: 1 })).rejects.toMatchObject({
      kind: 'conflict',
      message: 'stale-playlist',
    });
  });

  it('adds a song at the end', async () => {
    const { api, server } = setup({ 'POST /playlists/p1/songs': { status: 200, body: playlist } });

    await expect(api.addSong('p1', 's1')).resolves.toEqual(playlist);

    expect(server.calls[0]?.body).toEqual({ songId: 's1' });
  });

  it('deletes a playlist', async () => {
    const { api, server } = setup({ 'DELETE /playlists/p1': { status: 204 } });

    await expect(api.remove('p1')).resolves.toBeUndefined();

    expect(server.calls[0]?.route).toBe('DELETE /playlists/p1');
  });

  it('answers not found for a playlist of someone else', async () => {
    const { api } = setup({ 'GET /playlists/p9': { status: 404 } });

    await expect(api.get('p9')).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('reads the offline package, marked as a playlist', async () => {
    const hash = 'a'.repeat(64);
    const body = {
      manifest: {
        kind: 'playlist',
        eventId: 'p1',
        eventTitle: 'Ensaio',
        revision: 2,
        validUntil: '2026-12-21T12:00:00.000Z',
        items: [
          {
            itemKey: 'p1:s1',
            songVersionId: 'v1',
            hash,
            songTitle: 'Canto (fictício)',
            originalKey: 'G',
            eventKey: 'G',
            moment: null,
            momentName: null,
            links: { youtube: null, spotify: null },
          },
        ],
      },
      payloads: { v1: '[G]Letra' },
    };
    const { api } = setup({ 'GET /playlists/p1/offline-manifest': { status: 200, body } });

    const delivered = await api.offlinePackage('p1');

    expect(delivered.manifest).toMatchObject({ kind: 'playlist', eventId: 'p1', revision: 2 });
    expect(delivered.payloads).toEqual({ v1: '[G]Letra' });
  });

  it.each([
    ['a revision that is not a number', { ...playlist, revision: '2' }],
    ['a song without a version', { ...playlist, songs: [{ ...song, songVersionId: undefined }] }],
    ['songs that are not a list', { ...playlist, songs: 'x' }],
  ])('refuses a playlist with %s', async (_, body) => {
    const { api } = setup({ 'GET /playlists/p1': { status: 200, body } });

    await expect(api.get('p1')).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});

it('sends the selected arrangement and revision and reads it back', async () => {
  const arrangement = { key: 'Am', capo: 3 };
  const body = { ...playlist, songs: [{ ...song, arrangement }] };
  const { api, server } = setup({ 'POST /playlists/p1/songs': { status: 200, body } });
  expect(await api.addSong('p1', 's1', arrangement, 2)).toEqual(body);
  expect(server.calls[0]?.body).toEqual({ songId: 's1', arrangement, revision: 2 });
});
