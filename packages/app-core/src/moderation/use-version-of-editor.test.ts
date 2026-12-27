import { MOCK_IDS } from '@missa/api-client/mock';
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useVersionOfEditor } from './use-version-of-editor';

const { songs, users } = MOCK_IDS;
const editor = () =>
  renderCoreHook(() => useVersionOfEditor(songs.morningLight, undefined), { userId: users.carla });
const main = { id: 'song-gratitude', title: 'Gratidão', artist: 'Grupo' };

describe('useVersionOfEditor', () => {
  it('associates the song to the principal chosen, and makes it principal again', async () => {
    const { result, mock } = await editor();
    expect(result.current.draft).toBeNull();

    act(() => result.current.change({ main, kind: 'simplified' }));
    await act(() => result.current.save());

    expect(result.current.saved).toBe(true);
    const associated = await mock.client.songs.get(songs.morningLight);
    expect(associated.song.versionOf).toMatchObject({ kind: 'simplified', main: { id: main.id } });

    act(() => result.current.change(null));
    expect(result.current.saved).toBe(false);
    await act(() => result.current.save());

    expect((await mock.client.songs.get(songs.morningLight)).song.versionOf).toBeUndefined();
  });

  it('asks for the principal song before saving', async () => {
    const { result } = await editor();

    act(() => result.current.change({ main: null, kind: 'complete' }));
    await act(() => result.current.save());

    expect(result.current.error).toMatch(/Escolha a música principal/);
    expect(result.current.saved).toBe(false);
  });
});
