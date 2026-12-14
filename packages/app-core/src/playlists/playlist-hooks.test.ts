import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useAddToPlaylist } from './use-add-to-playlist';
import { usePlaylist, usePlaylists } from './use-playlists';
import { usePlaylistEditor } from './use-playlist-editor';
import { useCreatePlaylist } from './use-create-playlist';

const MERCY = 'song-mercy';
const PRESENCE = 'song-presence';
const MORNING = MOCK_IDS.songs.morningLight;

describe('usePlaylists', () => {
  it('lists the playlists of the account, and creating one shows it at once', async () => {
    const { result } = await renderCoreHook(() => ({
      list: usePlaylists(),
      create: useCreatePlaylist(),
    }));
    await waitFor(() => expect(result.current.list.data).toEqual([]));

    let created: Awaited<ReturnType<typeof result.current.create.create>> = null;
    await act(async () => {
      created = await result.current.create.create('  Ensaio  ');
    });

    expect(created).toMatchObject({ name: 'Ensaio', revision: 1 });
    await waitFor(() => expect(result.current.list.data?.map((p) => p.name)).toEqual(['Ensaio']));
  });

  it('keeps a refused name in the hook instead of throwing', async () => {
    const { result } = await renderCoreHook(() => useCreatePlaylist());

    let created: unknown = 'unset';
    await act(async () => {
      created = await result.current.create('   ');
    });

    expect(created).toBeNull();
    expect(result.current.failure).toMatchObject({ kind: 'validation' });
  });
});

describe('usePlaylistEditor (BR31)', () => {
  async function opened(songIds: string[] = []) {
    let id = 'not-created-yet';
    const rendered = await renderCoreHook(() => ({
      editor: usePlaylistEditor(id),
      list: usePlaylists(),
    }));
    const created = await rendered.mock.client.playlists.create({ name: 'Ensaio' });
    if (songIds.length > 0) {
      await rendered.mock.client.playlists.save(created.id, {
        name: 'Ensaio',
        songIds,
        revision: 1,
      });
    }
    id = created.id;
    rendered.rerender();
    await waitFor(() => expect(rendered.result.current.editor.playlist?.id).toBe(id));
    return { ...rendered, id };
  }

  const songsOf = (result: { current: { editor: ReturnType<typeof usePlaylistEditor> } }) =>
    result.current.editor.playlist?.songs.map((song) => song.songId);

  it('adds a song at the end and refreshes the list of playlists', async () => {
    const { result } = await opened([MERCY]);

    await act(() => result.current.editor.addSong(MORNING));

    expect(songsOf(result)).toEqual([MERCY, MORNING]);
    await waitFor(() => expect(result.current.list.data?.[0]?.songCount).toBe(2));
  });

  it('moves a song up and down, and stays put at the edges', async () => {
    const { result } = await opened([MERCY, PRESENCE, MORNING]);

    await act(() => result.current.editor.moveSong(MORNING, -1));
    expect(songsOf(result)).toEqual([MERCY, MORNING, PRESENCE]);
    await act(() => result.current.editor.moveSong(MERCY, -1));
    expect(songsOf(result)).toEqual([MERCY, MORNING, PRESENCE]);
    await act(() => result.current.editor.moveSong(MERCY, 1));
    expect(songsOf(result)).toEqual([MORNING, MERCY, PRESENCE]);
  });

  it('removes a song and renames the playlist', async () => {
    const { result } = await opened([MERCY, PRESENCE]);

    await act(() => result.current.editor.removeSong(MERCY));
    await act(() => result.current.editor.rename('  Novo nome  '));

    expect(songsOf(result)).toEqual([PRESENCE]);
    expect(result.current.editor.playlist?.name).toBe('Novo nome');
    expect(result.current.editor.playlist?.revision).toBe(4);
  });

  it('keeps the failure of a refused name and leaves the playlist as it was', async () => {
    const { result } = await opened([MERCY]);

    await act(() => result.current.editor.rename('  '));

    expect(result.current.editor.failure).toMatchObject({ kind: 'validation' });
    expect(result.current.editor.playlist?.name).toBe('Ensaio');
  });

  it('reloads and says so when another device changed the playlist first', async () => {
    const { result, mock, id } = await opened([MERCY]);
    await mock.client.playlists.addSong(id, PRESENCE);

    await act(() => result.current.editor.removeSong(MERCY));

    expect(result.current.editor.stale).toBe(true);
    await waitFor(() => expect(songsOf(result)).toEqual([MERCY, PRESENCE]));
  });

  it('deletes the playlist, and the list no longer has it', async () => {
    const { result, id } = await opened([MERCY]);

    let deleted = false;
    await act(async () => {
      deleted = await result.current.editor.delete();
    });

    expect(deleted).toBe(true);
    await waitFor(() => expect(result.current.list.data?.some((p) => p.id === id)).toBe(false));
  });

  it('answers not found for a playlist that is not the account’s', async () => {
    const { result } = await renderCoreHook(() => usePlaylist('someone-elses'));

    await waitFor(() => expect(result.current.error).toMatchObject({ kind: 'not_found' }));
  });
});

describe('useAddToPlaylist', () => {
  it('adds the song to a playlist and tells which', async () => {
    const { result, mock } = await renderCoreHook(() => useAddToPlaylist(MERCY));
    const created = await mock.client.playlists.create({ name: 'Ensaio' });
    await waitFor(() => expect(result.current.playlists.data).toBeDefined());
    await act(async () => {
      await result.current.playlists.refetch();
    });

    await act(() => result.current.addTo(created.id));

    expect(result.current.addedTo).toBe('Ensaio');
    expect((await mock.client.playlists.get(created.id)).songs.map((s) => s.songId)).toEqual([
      MERCY,
    ]);
  });

  it('creates a playlist already with the song', async () => {
    const { result, mock } = await renderCoreHook(() => useAddToPlaylist(MERCY));

    await act(() => result.current.createAndAdd('Nova'));

    const [only] = await mock.client.playlists.list();
    expect(only).toMatchObject({ name: 'Nova', songCount: 1 });
    expect(result.current.addedTo).toBe('Nova');
  });

  it('does not add twice when the song is already there', async () => {
    const { result, mock } = await renderCoreHook(() => useAddToPlaylist(MERCY));
    const created = await mock.client.playlists.create({ name: 'Ensaio' });
    await mock.client.playlists.addSong(created.id, MERCY);

    await act(() => result.current.addTo(created.id));

    expect((await mock.client.playlists.get(created.id)).revision).toBe(2);
  });
});
