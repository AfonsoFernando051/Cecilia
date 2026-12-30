import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSongTagsEditor } from './use-song-tags-editor';

const { songs, users } = MOCK_IDS;
const current = {
  moments: ['entrance'],
  seasons: [],
  themes: ['mass'],
  genres: [],
  celebrations: [],
} as const;

const editor = (userId: string = users.carla) =>
  renderCoreHook(() => useSongTagsEditor(songs.morningLight, current), { userId });

describe('useSongTagsEditor', () => {
  it('starts from what the song is marked for', async () => {
    const { result } = await editor();

    expect(result.current.tags).toEqual({
      moments: ['entrance'],
      seasons: [],
      themes: ['mass'],
      genres: [],
    });
  });

  it('saves the marks and says so, until something changes again', async () => {
    const { result, mock } = await editor();

    act(() => result.current.change({ seasons: ['lent'] }));
    await act(() => result.current.save());

    expect(result.current.saved).toBe(true);
    expect((await mock.client.songs.get(songs.morningLight)).song.tags.seasons).toEqual(['lent']);
    act(() => result.current.change({ moments: [] }));
    expect(result.current.saved).toBe(false);
  });

  it('saves the categories chosen', async () => {
    const { result, mock } = await editor();

    act(() => result.current.change({ themes: ['mass', 'adoration', 'our_lady'] }));
    await act(() => result.current.save());

    expect((await mock.client.songs.get(songs.morningLight)).song.tags.themes).toEqual([
      'mass',
      'adoration',
      'our_lady',
    ]);
  });

  it('lets Resenha/Fraternidade replace the other categories, and a later one replace it (BR29)', async () => {
    const { result } = await editor();
    act(() => result.current.change({ themes: ['mass', 'adoration'] }));

    act(() => result.current.change({ themes: ['mass', 'adoration', 'fellowship'] }));
    expect(result.current.tags).toEqual({
      moments: [],
      seasons: [],
      themes: ['fellowship'],
      genres: [],
    });

    act(() => result.current.change({ themes: ['fellowship', 'our_lady'] }));
    expect(result.current.tags).toEqual({
      moments: [],
      seasons: [],
      themes: ['our_lady'],
      genres: [],
    });
  });

  it('saves the genres of a Resenha/Fraternidade song (BR83)', async () => {
    const { result, mock } = await editor();

    act(() => result.current.change({ themes: ['fellowship'] }));
    act(() => result.current.change({ genres: ['reggae', 'rock'] }));
    await act(() => result.current.save());

    expect((await mock.client.songs.get(songs.morningLight)).song.tags.genres).toEqual([
      'rock',
      'reggae',
    ]);
  });

  it('drops the moments and seasons when Mass is unmarked, and does not bring them back', async () => {
    const { result, mock } = await editor();
    act(() => result.current.change({ seasons: ['lent'] }));

    act(() => result.current.change({ themes: ['adoration'] }));
    expect(result.current.tags).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
      genres: [],
    });
    await act(() => result.current.save());

    expect((await mock.client.songs.get(songs.morningLight)).song.tags).toMatchObject({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
    act(() => result.current.change({ themes: ['mass', 'adoration'] }));
    expect(result.current.tags).toMatchObject({ moments: [], seasons: [] });
  });

  it('keeps what the server refused so the screen can show it', async () => {
    const { result } = await editor(users.ana);

    await act(() => result.current.save());

    await waitFor(() => expect(result.current.failure).toMatchObject({ kind: 'forbidden' }));
    expect(result.current.saved).toBe(false);
  });
});
