import type { OfflinePackageDto } from '@missa/api-client';
import type { Playlist, PlaylistSummary } from '@missa/domain';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { approve } from './approval-fixtures';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { setlistFixtures } from './setlist-fixtures';
import { AccountDeletions } from '../src/identity/application/account-deletions';

let api: Harness;
const { account } = ministryFixtures(() => api);
const { publishedSong, submitSong } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

const create = (token: string, name = 'Ensaio de sábado') =>
  api.request('/playlists', token, { body: { name } });
const get = (token: string, id: string) => api.request(`/playlists/${id}`, token);
const save = (token: string, id: string, body: Record<string, unknown>) =>
  api.request(`/playlists/${id}`, token, { method: 'PUT', body });
const add = (token: string, id: string, songId: string) =>
  api.request(`/playlists/${id}/songs`, token, { body: { songId } });
const remove = (token: string, id: string) =>
  api.request(`/playlists/${id}`, token, { method: 'DELETE' });

async function created(token: string, name?: string) {
  const response = await create(token, name);
  expect(response.status).toBe(201);
  return (await response.json()) as Playlist;
}

describe('playlists (BR33)', () => {
  it('creates, lists, reads and deletes a playlist of the account', async () => {
    const { token } = await account();
    const playlist = await created(token, '  Ensaio de sábado  ');

    expect(playlist).toEqual({
      id: expect.any(String),
      name: 'Ensaio de sábado',
      revision: 1,
      songs: [],
    });
    const listed = (await (await api.request('/playlists', token)).json()) as PlaylistSummary[];
    expect(listed).toEqual([
      expect.objectContaining({ id: playlist.id, name: 'Ensaio de sábado', songCount: 0 }),
    ]);
    expect((await get(token, playlist.id)).status).toBe(200);
    expect((await remove(token, playlist.id)).status).toBe(204);
    expect((await get(token, playlist.id)).status).toBe(404);
  });

  it('keeps the songs in the order given, in the version published today', async () => {
    const { token } = await account();
    const first = await publishedSong();
    const second = await publishedSong();
    const playlist = await created(token);

    const response = await save(token, playlist.id, {
      name: 'Ensaio',
      songIds: [second.songId, first.songId],
      revision: 1,
    });

    expect(response.status).toBe(200);
    const saved = (await response.json()) as Playlist;
    expect(saved.revision).toBe(2);
    expect(saved.songs).toEqual([
      expect.objectContaining({
        songId: second.songId,
        songVersionId: second.versionId,
        originalKey: 'G',
      }),
      expect.objectContaining({ songId: first.songId, songVersionId: first.versionId }),
    ]);
    expect(
      ((await (await get(token, playlist.id)).json()) as Playlist).songs.map((s) => s.songId),
    ).toEqual([second.songId, first.songId]);
  });

  it('stores sound key and capo per song, including after reorder and in downloads', async () => {
    const { token } = await account();
    const { songId } = await publishedSong();
    const second = await publishedSong();
    const { id } = await created(token);
    const put = (key: string, capo: number) =>
      api.request(`/playlists/${id}/songs`, token, {
        body: { songId, arrangement: { key, capo } },
      });
    const other = await created(token);
    await add(token, other.id, songId);
    const first = await put('A', 2);
    expect(first.status).toBe(200);
    expect(((await first.json()) as Playlist).songs[0]?.arrangement).toEqual({ key: 'A', capo: 2 });
    expect(((await (await put('A', 2)).json()) as Playlist).revision).toBe(2);
    for (const [key, capo] of [
      ['H', 0],
      ['D', -1],
      ['D', 13],
      ['D', 1.5],
    ] as const)
      expect((await put(key, capo)).status).toBe(400);
    await add(token, id, second.songId);
    await save(token, id, { name: 'Teste', songIds: [second.songId, songId], revision: 3 });
    const snapshot = (await (
      await api.request(`/playlists/${id}/offline-manifest`, token)
    ).json()) as OfflinePackageDto;
    expect(snapshot.manifest.items[1]).toMatchObject({ eventKey: 'A', capo: 2 });
    const updated = (await (await put('D', 0)).json()) as Playlist;
    const stale = await api.request(`/playlists/${id}/songs`, token, {
      body: { songId, arrangement: { key: 'C', capo: 1 }, revision: 2 },
    });
    expect(stale.status).toBe(409);
    const independent = (await (await get(token, other.id)).json()) as Playlist;
    expect(independent.songs[0]?.arrangement).toBeUndefined();
    expect(updated.revision).toBe(5);
    expect(updated.songs).toHaveLength(2);
    expect(updated.songs[1]?.arrangement).toEqual({ key: 'D', capo: 0 });
  });

  it('appends a song once, and the repeat changes nothing', async () => {
    const { token } = await account();
    const song = await publishedSong();
    const playlist = await created(token);

    const first = (await (await add(token, playlist.id, song.songId)).json()) as Playlist;
    const again = (await (await add(token, playlist.id, song.songId)).json()) as Playlist;

    expect(first.revision).toBe(2);
    expect(again.revision).toBe(2);
    expect(again.songs).toHaveLength(1);
  });

  it('follows the newest published version of a song', async () => {
    const { token } = await account();
    const song = await publishedSong();
    const playlist = await created(token);
    await add(token, playlist.id, song.songId);
    const proposal = (await (
      await api.request(`/songs/${song.songId}/versions`, song.author.token, {
        body: { chordPro: '[A]Outra letra fictícia', originalKey: 'A' },
      })
    ).json()) as { id: string };
    expect(
      (
        await api.request(`/moderation/submissions/${proposal.id}/decision`, song.judge.token, {
          body: approve(),
        })
      ).status,
    ).toBe(204);

    const read = (await (await get(token, playlist.id)).json()) as Playlist;

    expect(read.songs[0]).toMatchObject({ songVersionId: proposal.id, originalKey: 'A' });
    expect(read.revision).toBe(2);
  });

  it('keeps the complete sheet when a simplified one is published (BR58)', async () => {
    const { token } = await account();
    const song = await publishedSong();
    const playlist = await created(token);
    await add(token, playlist.id, song.songId);
    await api.database.query(
      `INSERT INTO song_versions (song_id, revision, chordpro, original_key, status, kind)
       VALUES ($1, 99, '[C]Letra fictícia', 'C', 'published', 'simplified')`,
      [song.songId],
    );

    const read = (await (await get(token, playlist.id)).json()) as Playlist;

    expect(read.songs[0]?.songVersionId).toBe(song.versionId);
  });

  it('hides a song taken down from the Library (BR12)', async () => {
    const { token } = await account();
    const kept = await publishedSong();
    const gone = await publishedSong();
    const playlist = await created(token);
    await save(token, playlist.id, {
      name: 'Lista',
      songIds: [gone.songId, kept.songId],
      revision: 1,
    });
    await api.request(`/moderation/songs/${gone.songId}/take-down`, gone.judge.token, {
      body: { reason: 'Sem autorização' },
    });

    const read = (await (await get(token, playlist.id)).json()) as Playlist;
    const listed = (await (await api.request('/playlists', token)).json()) as PlaylistSummary[];

    expect(read.songs.map((s) => s.songId)).toEqual([kept.songId]);
    expect(listed[0]?.songCount).toBe(1);
  });

  it('is invisible to every other account', async () => {
    const owner = await account();
    const stranger = await account();
    const song = await publishedSong();
    const playlist = await created(owner.token);

    expect((await get(stranger.token, playlist.id)).status).toBe(404);
    expect(
      (await save(stranger.token, playlist.id, { name: 'X', songIds: [], revision: 1 })).status,
    ).toBe(404);
    expect((await add(stranger.token, playlist.id, song.songId)).status).toBe(404);
    expect((await remove(stranger.token, playlist.id)).status).toBe(404);
    expect(
      (await api.request(`/playlists/${playlist.id}/offline-manifest`, stranger.token)).status,
    ).toBe(404);
    expect((await (await api.request('/playlists', stranger.token)).json()) as unknown[]).toEqual(
      [],
    );
    expect((await get(owner.token, playlist.id)).status).toBe(200);
  });

  it('requires a session', async () => {
    expect((await api.request('/playlists')).status).toBe(401);
  });

  it('refuses a save made on an outdated revision, keeping the newer one', async () => {
    const { token } = await account();
    const playlist = await created(token);
    await save(token, playlist.id, { name: 'Nova', songIds: [], revision: 1 });

    const stale = await save(token, playlist.id, { name: 'Antiga', songIds: [], revision: 1 });

    expect(stale.status).toBe(409);
    expect(await errorMessage(stale)).toBe('stale-playlist');
    expect(((await (await get(token, playlist.id)).json()) as Playlist).name).toBe('Nova');
  });

  it('raises the revision only when something changed', async () => {
    const { token } = await account();
    const playlist = await created(token);

    const same = (await (
      await save(token, playlist.id, { name: playlist.name, songIds: [], revision: 1 })
    ).json()) as Playlist;
    const renamed = (await (
      await save(token, playlist.id, { name: 'Outro nome', songIds: [], revision: 1 })
    ).json()) as Playlist;

    expect(same.revision).toBe(1);
    expect(renamed.revision).toBe(2);
  });

  it('refuses a repeated song, an unknown song, a song not yet published and a blank name', async () => {
    const { token } = await account();
    const song = await publishedSong();
    const pending = await submitSong(token);
    const playlist = await created(token);
    const body = (songIds: string[], name = 'Lista') => ({ name, songIds, revision: 1 });

    const repeated = await save(token, playlist.id, body([song.songId, song.songId]));
    const unknown = await save(token, playlist.id, body(['5a2c9d6e-0000-4000-8000-000000000000']));
    const unpublished = await save(token, playlist.id, body([pending.id]));
    const blank = await save(token, playlist.id, body([], '   '));

    expect(await errorMessage(repeated)).toBe('duplicate-song');
    expect(await errorMessage(unknown)).toBe('song-unavailable');
    expect(await errorMessage(unpublished)).toBe('song-unavailable');
    expect(await errorMessage(blank)).toBe('invalid-playlist-name');
    expect([repeated, unknown, unpublished, blank].map((r) => r.status)).toEqual([
      400, 400, 400, 400,
    ]);
    expect((await add(token, playlist.id, pending.id)).status).toBe(400);
  });

  it('refuses a malformed body', async () => {
    const { token } = await account();
    const playlist = await created(token);

    expect((await api.request('/playlists', token, { body: { name: 'A', extra: 1 } })).status).toBe(
      400,
    );
    expect(
      (await save(token, playlist.id, { name: 'A', songIds: ['x'], revision: 1 })).status,
    ).toBe(400);
    expect((await get(token, 'not-a-uuid')).status).toBe(400);
  });

  it('refuses the 51st playlist of an account only', async () => {
    const { token } = await account();
    const other = await account();
    for (let n = 0; n < 50; n += 1) await created(token, `Lista ${n}`);

    const over = await create(token, 'Uma a mais');

    expect(over.status).toBe(400);
    expect(await errorMessage(over)).toBe('playlist-limit');
    expect((await create(other.token)).status).toBe(201);
  }, 30_000);

  it('does not pass the limit when many are created at once', async () => {
    const { token, userId } = await account();

    const responses = await Promise.all(
      Array.from({ length: 55 }, (_, n) => create(token, `Lista ${n}`)),
    );

    const { rows } = await api.database.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM playlists WHERE owner_id = $1',
      [userId],
    );
    expect(rows[0]?.total).toBe(50);
    expect(responses.filter((response) => response.status === 201)).toHaveLength(50);
    expect(responses.filter((response) => response.status === 400)).toHaveLength(5);
  }, 30_000);
});

describe('playlist offline package (BR36)', () => {
  const download = (token: string, id: string) =>
    api.request(`/playlists/${id}/offline-manifest`, token);

  it('delivers the chords and a hash for each song, with the revision of the playlist', async () => {
    const { token } = await account();
    const first = await publishedSong();
    const second = await publishedSong();
    const playlist = await created(token);
    await save(token, playlist.id, {
      name: 'Ensaio',
      songIds: [second.songId, first.songId],
      revision: 1,
    });

    const response = await download(token, playlist.id);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const { manifest, payloads } = (await response.json()) as OfflinePackageDto;
    expect(manifest).toMatchObject({
      kind: 'playlist',
      eventId: playlist.id,
      eventTitle: 'Ensaio',
      revision: 2,
    });
    expect(manifest.items.map((entry) => entry.itemKey)).toEqual([
      `${playlist.id}:${second.songId}`,
      `${playlist.id}:${first.songId}`,
    ]);
    for (const entry of manifest.items) {
      expect(entry.hash).toBe(sha256(payloads[entry.songVersionId] ?? ''));
      expect(entry).toMatchObject({ moment: null, momentName: null, eventKey: entry.originalKey });
    }
  });

  it('keeps the revision when a song is taken down, and no longer delivers it', async () => {
    const { token } = await account();
    const kept = await publishedSong();
    const gone = await publishedSong();
    const playlist = await created(token);
    await save(token, playlist.id, { name: 'L', songIds: [gone.songId, kept.songId], revision: 1 });
    await api.request(`/moderation/songs/${gone.songId}/take-down`, gone.judge.token, {
      body: { reason: 'Sem autorização' },
    });

    const { manifest, payloads } = (await (
      await download(token, playlist.id)
    ).json()) as OfflinePackageDto;

    expect(manifest.revision).toBe(2);
    expect(manifest.items.map((entry) => entry.songVersionId)).toEqual([kept.versionId]);
    expect(Object.keys(payloads)).toEqual([kept.versionId]);
  });

  it('answers not found once the playlist is deleted, so the device drops its copy', async () => {
    const { token } = await account();
    const playlist = await created(token);
    await remove(token, playlist.id);

    expect((await download(token, playlist.id)).status).toBe(404);
  });
});

describe('erasing an account (ADR-022)', () => {
  it('deletes the playlists of the account when it is purged, and only those', async () => {
    const leaving = await account();
    const staying = await account();
    const song = await publishedSong();
    const gone = await created(leaving.token);
    await add(leaving.token, gone.id, song.songId);
    const kept = await created(staying.token);
    expect(
      (await api.request('/me/deletion', leaving.token, { method: 'POST', body: {} })).status,
    ).toBeLessThan(300);
    await api.database.query(
      "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
      [leaving.userId],
    );

    await api.get(AccountDeletions).purgeDue();

    const { rows } = await api.database.query<{ id: string }>(
      'SELECT id FROM playlists WHERE id = ANY($1::uuid[])',
      [[gone.id, kept.id]],
    );
    expect(rows.map((row) => row.id)).toEqual([kept.id]);
    const songs = await api.database.query('SELECT 1 FROM playlist_songs WHERE playlist_id = $1', [
      gone.id,
    ]);
    expect(songs.rowCount).toBe(0);
  });
});
