import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const now = () => new Date('2026-11-30T12:00:00.000Z');
const MERCY = 'song-mercy';
const MORNING = MOCK_IDS.songs.morningLight;

let mock: MockApiClient;
let api: ApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now });
  api = mock.client;
  await api.session.signIn({ email: 'ana@exemplo.invalid', password: 'qualquer' });
});

describe('playlists in the demonstration (BR33)', () => {
  it('creates an empty playlist, trimming the name, and lists it', async () => {
    const created = await api.playlists.create({ name: '  Ensaio de sábado ' });

    expect(created).toEqual({
      id: expect.any(String),
      name: 'Ensaio de sábado',
      revision: 1,
      songs: [],
    });
    expect(await api.playlists.list()).toEqual([
      expect.objectContaining({
        id: created.id,
        name: 'Ensaio de sábado',
        songCount: 0,
        revision: 1,
      }),
    ]);
  });

  it('refuses a blank name, an over-long name and the 51st playlist', async () => {
    await expect(api.playlists.create({ name: ' ' })).rejects.toMatchObject({
      kind: 'validation',
      message: 'invalid-playlist-name',
    });
    await expect(api.playlists.create({ name: 'a'.repeat(81) })).rejects.toMatchObject({
      kind: 'validation',
    });
    for (let n = 0; n < 50; n += 1) await api.playlists.create({ name: `Lista ${n}` });
    await expect(api.playlists.create({ name: 'Mais uma' })).rejects.toMatchObject({
      kind: 'validation',
      message: 'playlist-limit',
    });
  });

  it('keeps the songs in order, in the version published today', async () => {
    const { id } = await api.playlists.create({ name: 'Lista' });

    const saved = await api.playlists.save(id, {
      name: 'Lista',
      songIds: [MERCY, MORNING],
      revision: 1,
    });

    expect(saved.revision).toBe(2);
    expect(saved.songs.map((song) => song.songId)).toEqual([MERCY, MORNING]);
    expect(saved.songs[1]).toMatchObject({ title: 'Luz da Manhã', originalKey: 'G' });
    expect(saved.songs[0]?.songVersionId).toEqual(expect.any(String));
  });

  it('refuses a stale revision, a repeated song, an unknown song and too many songs', async () => {
    const { id } = await api.playlists.create({ name: 'Lista' });
    await api.playlists.addSong(id, MERCY);

    await expect(
      api.playlists.save(id, { name: 'X', songIds: [], revision: 1 }),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'stale-playlist' });
    await expect(
      api.playlists.save(id, { name: 'X', songIds: [MERCY, MERCY], revision: 2 }),
    ).rejects.toMatchObject({ kind: 'validation', message: 'duplicate-song' });
    await expect(
      api.playlists.save(id, { name: 'X', songIds: ['nope'], revision: 2 }),
    ).rejects.toMatchObject({ kind: 'validation', message: 'song-unavailable' });
    await expect(
      api.playlists.save(id, {
        name: 'X',
        songIds: Array.from({ length: 201 }, (_, n) => `s${n}`),
        revision: 2,
      }),
    ).rejects.toMatchObject({ kind: 'validation', message: 'too-many-songs' });
  });

  it('adds a song at the end once; repeating changes nothing', async () => {
    const { id } = await api.playlists.create({ name: 'Lista' });
    await api.playlists.addSong(id, MORNING);
    const second = await api.playlists.addSong(id, MERCY);
    const repeated = await api.playlists.addSong(id, MERCY);

    expect(second.songs.map((song) => song.songId)).toEqual([MORNING, MERCY]);
    expect(repeated.revision).toBe(second.revision);
  });

  it('does not raise the revision when nothing changed', async () => {
    const { id, name } = await api.playlists.create({ name: 'Lista' });

    expect((await api.playlists.save(id, { name, songIds: [], revision: 1 })).revision).toBe(1);
  });

  it('deletes a playlist', async () => {
    const { id } = await api.playlists.create({ name: 'Lista' });

    await api.playlists.remove(id);

    await expect(api.playlists.get(id)).rejects.toMatchObject({ kind: 'not_found' });
    expect(await api.playlists.list()).toEqual([]);
  });

  it('is invisible to another account', async () => {
    const { id } = await api.playlists.create({ name: 'Da Ana' });
    await mock.controls.signInAs('user-bruno');

    await expect(api.playlists.get(id)).rejects.toMatchObject({ kind: 'not_found' });
    await expect(api.playlists.remove(id)).rejects.toMatchObject({ kind: 'not_found' });
    await expect(api.playlists.offlinePackage(id)).rejects.toMatchObject({ kind: 'not_found' });
    expect(await api.playlists.list()).toEqual([]);
  });

  it('needs a session', async () => {
    await api.session.signOut();

    await expect(api.playlists.list()).rejects.toMatchObject({ kind: 'unauthorized' });
  });

  it('does not hand out a copy of the stored data', async () => {
    const { id } = await api.playlists.create({ name: 'Lista' });
    const first = await api.playlists.get(id);
    (first.songs as unknown[]).push('lixo');

    expect((await api.playlists.get(id)).songs).toEqual([]);
  });
});

describe('playlist offline package in the demonstration (BR36)', () => {
  it('delivers a playlist copy whose hashes match the chords', async () => {
    const { id } = await api.playlists.create({ name: 'Ensaio' });
    await api.playlists.save(id, { name: 'Ensaio', songIds: [MERCY, MORNING], revision: 1 });

    const { manifest, payloads } = await api.playlists.offlinePackage(id);

    expect(manifest).toMatchObject({
      kind: 'playlist',
      eventId: id,
      eventTitle: 'Ensaio',
      revision: 2,
    });
    expect(manifest.items.map((item) => item.itemKey)).toEqual([
      `${id}:${MERCY}`,
      `${id}:${MORNING}`,
    ]);
    expect(manifest.items.every((item) => payloads[item.songVersionId] !== undefined)).toBe(true);
    expect(manifest.items[0]).toMatchObject({ moment: null, momentName: null });
    expect(manifest.items[0]?.eventKey).toBe(manifest.items[0]?.originalKey);
  });
});
