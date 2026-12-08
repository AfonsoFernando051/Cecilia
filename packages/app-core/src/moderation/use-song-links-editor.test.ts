import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSongLinksEditor } from './use-song-links-editor';

const { songs, users } = MOCK_IDS;
const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
const none = { youtube: null, spotify: null };

const editor = (userId: string = users.carla) =>
  renderCoreHook(() => useSongLinksEditor(songs.morningLight, none), { userId });

describe('useSongLinksEditor', () => {
  it('saves the typed links and says so', async () => {
    const { result, mock } = await editor();

    act(() => result.current.change('youtube', YOUTUBE));
    await act(() => result.current.save());

    expect(result.current.saved).toBe(true);
    expect((await mock.client.songs.get(songs.morningLight)).song.links.youtube).toBe(YOUTUBE);
  });

  it('starts from the links the song has', async () => {
    const { result } = await renderCoreHook(() =>
      useSongLinksEditor(songs.morningLight, { youtube: YOUTUBE, spotify: null }),
    );

    expect(result.current.fields).toEqual({ youtube: YOUTUBE, spotify: '' });
  });

  it('points at the wrong field and forgets the error once it is typed again', async () => {
    const { result } = await editor();

    act(() => result.current.change('spotify', YOUTUBE));
    await act(() => result.current.save());
    expect(result.current.errors).toEqual({ spotify: 'Use um link https de faixa do Spotify.' });
    expect(result.current.saved).toBe(false);

    act(() => result.current.change('spotify', ''));
    expect(result.current.errors).toEqual({});
  });

  it('keeps what the server refused so the screen can show it', async () => {
    const { result } = await editor(users.ana);

    act(() => result.current.change('youtube', YOUTUBE));
    await act(() => result.current.save());

    await waitFor(() => expect(result.current.failure).toMatchObject({ kind: 'forbidden' }));
    expect(result.current.saved).toBe(false);
  });
});
