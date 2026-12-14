import type { PlaylistSong } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  FixedClock,
  RecordingTransactions,
  SequentialIds,
  refusalOf,
} from '../../kernel/application/fakes';
import type { PlaylistRepository, PublishedSongs, StoredPlaylist } from './ports';
import { Playlists } from './playlists';

const OWNER = 'owner';
const STRANGER = 'stranger';

const song = (id: string): PlaylistSong => ({
  songId: `song-${id}`,
  songVersionId: `version-${id}`,
  title: `Canto ${id} (fictício)`,
  artist: 'Artista',
  originalKey: 'G',
});

class InMemoryPlaylists implements PlaylistRepository {
  readonly stored = new Map<string, StoredPlaylist>();
  locked: string[] = [];

  listOf(ownerId: string) {
    return Promise.resolve(
      [...this.stored.values()]
        .filter((playlist) => playlist.ownerId === ownerId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    );
  }

  lockOwner(ownerId: string) {
    this.locked.push(ownerId);
    return Promise.resolve();
  }

  count(ownerId: string) {
    return Promise.resolve([...this.stored.values()].filter((p) => p.ownerId === ownerId).length);
  }

  find(playlistId: string, ownerId: string) {
    const playlist = this.stored.get(playlistId);
    return Promise.resolve(playlist?.ownerId === ownerId ? playlist : null);
  }

  insert(playlist: { id: string; ownerId: string; name: string }, now: Date) {
    const created = { ...playlist, revision: 1, songIds: [], updatedAt: now.toISOString() };
    this.stored.set(created.id, created);
    return Promise.resolve(created);
  }

  replace(playlistId: string, change: { name: string; songIds: readonly string[] }, now: Date) {
    const current = this.stored.get(playlistId);
    if (!current) throw new Error('missing');
    const next = {
      ...current,
      ...change,
      revision: current.revision + 1,
      updatedAt: now.toISOString(),
    };
    this.stored.set(playlistId, next);
    return Promise.resolve(next);
  }

  delete(playlistId: string) {
    this.stored.delete(playlistId);
    return Promise.resolve();
  }

  deleteAllOf(ownerId: string) {
    for (const [id, playlist] of this.stored)
      if (playlist.ownerId === ownerId) this.stored.delete(id);
    return Promise.resolve();
  }
}

class Catalog implements PublishedSongs {
  /** Músicas publicadas; tirar uma daqui é retirá-la da Biblioteca (BR12). */
  readonly published = new Map(['a', 'b', 'c', 'd'].map((id) => [`song-${id}`, song(id)]));

  current(songIds: readonly string[]) {
    return Promise.resolve(
      new Map(
        songIds.flatMap((id) => {
          const found = this.published.get(id);
          return found ? [[id, found] as const] : [];
        }),
      ),
    );
  }
}

describe('Playlists (BR31, ADR-037)', () => {
  let repository: InMemoryPlaylists;
  let catalog: Catalog;
  let clock: FixedClock;
  let transactions: RecordingTransactions;
  let playlists: Playlists;

  beforeEach(() => {
    repository = new InMemoryPlaylists();
    catalog = new Catalog();
    clock = new FixedClock(new Date('2026-12-14T12:00:00.000Z'));
    transactions = new RecordingTransactions();
    playlists = new Playlists({
      playlists: repository,
      catalog,
      ids: new SequentialIds('playlist'),
      clock,
      transactions,
    });
  });

  describe('create', () => {
    it('creates an empty playlist at revision 1, with the name trimmed', async () => {
      const created = await playlists.create(OWNER, '  Ensaio de sábado ');

      expect(created).toEqual({
        id: 'playlist-1',
        name: 'Ensaio de sábado',
        revision: 1,
        songs: [],
      });
      expect(repository.stored.get('playlist-1')?.ownerId).toBe(OWNER);
    });

    it('refuses an empty name', async () => {
      expect(await refusalOf(playlists.create(OWNER, '   '))).toEqual({
        kind: 'invalid',
        code: 'invalid-playlist-name',
      });
    });

    it('refuses a name over 80 characters', async () => {
      expect(await refusalOf(playlists.create(OWNER, 'a'.repeat(81)))).toEqual({
        kind: 'invalid',
        code: 'invalid-playlist-name',
      });
    });

    it('refuses the 51st playlist of an account, and lets another account create', async () => {
      for (let n = 0; n < 50; n += 1) await playlists.create(OWNER, `Lista ${n}`);

      expect(await refusalOf(playlists.create(OWNER, 'Uma a mais'))).toEqual({
        kind: 'invalid',
        code: 'playlist-limit',
      });
      expect((await playlists.create(STRANGER, 'Minha')).name).toBe('Minha');
    });

    it('locks the account before counting, so concurrent creations cannot pass the limit', async () => {
      await playlists.create(OWNER, 'Lista');

      expect(repository.locked).toEqual([OWNER]);
      expect(transactions.committed).toBe(1);
    });
  });

  describe('list', () => {
    it('shows only the playlists of the account, newest first, with the count of songs', async () => {
      const first = await playlists.create(OWNER, 'Primeira');
      clock.instant = new Date('2026-12-14T13:00:00.000Z');
      const second = await playlists.create(OWNER, 'Segunda');
      await playlists.create(STRANGER, 'De outra pessoa');
      await playlists.addSong(OWNER, first.id, 'song-a');

      const listed = await playlists.list(OWNER);

      expect(listed.map((p) => [p.name, p.songCount])).toEqual([
        ['Primeira', 1],
        ['Segunda', 0],
      ]);
      expect(listed[0]?.id).toBe(first.id);
      expect(listed[1]?.id).toBe(second.id);
    });

    it('does not count a withdrawn song', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.save(OWNER, created.id, {
        name: 'Lista',
        songIds: ['song-a', 'song-b'],
        revision: 1,
      });
      catalog.published.delete('song-b');

      expect((await playlists.list(OWNER))[0]?.songCount).toBe(1);
    });
  });

  describe('get', () => {
    it('gives the songs in order, each with the current published version', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.save(OWNER, created.id, {
        name: 'Lista',
        songIds: ['song-c', 'song-a'],
        revision: 1,
      });

      const found = await playlists.get(OWNER, created.id);

      expect(found.songs).toEqual([song('c'), song('a')]);
      expect(found.revision).toBe(2);
    });

    it('hides a withdrawn song (BR12)', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.save(OWNER, created.id, {
        name: 'Lista',
        songIds: ['song-a', 'song-b'],
        revision: 1,
      });
      catalog.published.delete('song-a');

      expect((await playlists.get(OWNER, created.id)).songs).toEqual([song('b')]);
    });

    it('answers not found to another account, as if it did not exist', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      expect(await refusalOf(playlists.get(STRANGER, created.id))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
      expect(await refusalOf(playlists.get(OWNER, 'unknown'))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
    });
  });

  describe('save', () => {
    it('renames, reorders and raises the revision', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.save(OWNER, created.id, {
        name: 'Lista',
        songIds: ['song-a', 'song-b', 'song-c'],
        revision: 1,
      });

      const saved = await playlists.save(OWNER, created.id, {
        name: ' Ensaio ',
        songIds: ['song-c', 'song-a'],
        revision: 2,
      });

      expect(saved.name).toBe('Ensaio');
      expect(saved.songs.map((s) => s.songId)).toEqual(['song-c', 'song-a']);
      expect(saved.revision).toBe(3);
    });

    it('does not raise the revision when nothing changed', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      const saved = await playlists.save(OWNER, created.id, {
        name: 'Lista',
        songIds: [],
        revision: 1,
      });

      expect(saved.revision).toBe(1);
    });

    it('refuses a stale revision, so a device never overwrites a newer change', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.addSong(OWNER, created.id, 'song-a');

      expect(
        await refusalOf(
          playlists.save(OWNER, created.id, { name: 'Outra', songIds: [], revision: 1 }),
        ),
      ).toEqual({ kind: 'conflict', code: 'stale-playlist' });
      expect((await playlists.get(OWNER, created.id)).name).toBe('Lista');
    });

    it('refuses a repeated song, too many songs, and a bad name', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      const base = { name: 'Lista', revision: 1 };

      expect(
        await refusalOf(
          playlists.save(OWNER, created.id, { ...base, songIds: ['song-a', 'song-a'] }),
        ),
      ).toEqual({ kind: 'invalid', code: 'duplicate-song' });
      expect(
        await refusalOf(
          playlists.save(OWNER, created.id, {
            ...base,
            songIds: Array.from({ length: 201 }, (_, n) => `song-${n}`),
          }),
        ),
      ).toEqual({ kind: 'invalid', code: 'too-many-songs' });
      expect(
        await refusalOf(playlists.save(OWNER, created.id, { ...base, name: '', songIds: [] })),
      ).toEqual({ kind: 'invalid', code: 'invalid-playlist-name' });
    });

    it('refuses a song that is not published', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      expect(
        await refusalOf(
          playlists.save(OWNER, created.id, {
            name: 'Lista',
            songIds: ['song-a', 'song-zzz'],
            revision: 1,
          }),
        ),
      ).toEqual({ kind: 'invalid', code: 'song-unavailable' });
    });

    it('answers not found to another account', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      expect(
        await refusalOf(
          playlists.save(STRANGER, created.id, { name: 'X', songIds: [], revision: 1 }),
        ),
      ).toEqual({ kind: 'not-found', code: undefined });
    });
  });

  describe('addSong', () => {
    it('puts the song at the end and raises the revision', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.addSong(OWNER, created.id, 'song-a');

      const added = await playlists.addSong(OWNER, created.id, 'song-b');

      expect(added.songs.map((s) => s.songId)).toEqual(['song-a', 'song-b']);
      expect(added.revision).toBe(3);
    });

    it('does nothing when the song is already there', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      await playlists.addSong(OWNER, created.id, 'song-a');

      const again = await playlists.addSong(OWNER, created.id, 'song-a');

      expect(again.songs).toHaveLength(1);
      expect(again.revision).toBe(2);
    });

    it('refuses a song that is not published, and a full playlist', async () => {
      const created = await playlists.create(OWNER, 'Lista');
      expect(await refusalOf(playlists.addSong(OWNER, created.id, 'song-zzz'))).toEqual({
        kind: 'invalid',
        code: 'song-unavailable',
      });

      for (let n = 0; n < 200; n += 1)
        catalog.published.set(`s${n}`, { ...song('a'), songId: `s${n}` });
      repository.stored.set(created.id, {
        ...(repository.stored.get(created.id) as StoredPlaylist),
        songIds: Array.from({ length: 200 }, (_, n) => `s${n}`),
      });
      expect(await refusalOf(playlists.addSong(OWNER, created.id, 'song-a'))).toEqual({
        kind: 'invalid',
        code: 'too-many-songs',
      });
    });

    it('answers not found to another account', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      expect(await refusalOf(playlists.addSong(STRANGER, created.id, 'song-a'))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
    });
  });

  describe('remove', () => {
    it('deletes the playlist of the account', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      await playlists.remove(OWNER, created.id);

      expect(repository.stored.size).toBe(0);
    });

    it('does not delete the playlist of another account', async () => {
      const created = await playlists.create(OWNER, 'Lista');

      expect(await refusalOf(playlists.remove(STRANGER, created.id))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
      expect(repository.stored.size).toBe(1);
    });
  });

  it('erases every playlist of an account when the account is erased (ADR-022)', async () => {
    await playlists.create(OWNER, 'Lista');
    await playlists.create(STRANGER, 'Outra');

    await playlists.eraseOf(OWNER);

    expect([...repository.stored.values()].map((p) => p.ownerId)).toEqual([STRANGER]);
  });
});
