import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWrapper } from '../test/wrapper';
import { useSetlistEditor } from './use-setlist-editor';

const { ministries } = MOCK_IDS;

async function emptyRehearsal() {
  const mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(MOCK_IDS.users.ana);
  const event = await mock.client.events.create({
    ministryId: ministries.parish,
    type: 'rehearsal',
    title: 'Ensaio',
    startsAt: '2027-01-10T14:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Salão (fictício)',
  });
  const playlist = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  await mock.client.playlists.save(playlist.id, {
    name: playlist.name,
    songIds: ['song-mercy', MOCK_IDS.songs.morningLight],
    revision: 1,
  });
  const { result } = renderHook(() => useSetlistEditor(event.id), { wrapper: renderWrapper(mock) });
  await waitFor(() => expect(result.current.server?.canEdit).toBe(true));
  return { mock, event, playlist, result };
}

describe('useSetlistEditor with a playlist (BR34)', () => {
  it('copies the playlist into the draft, in order and in the original key, as a local edit', async () => {
    const { mock, event, playlist, result } = await emptyRehearsal();

    await act(() => result.current.reuseFromPlaylist(playlist.id));

    const items = result.current.draft.items;
    expect(items.map((item) => item.songId)).toEqual(['song-mercy', MOCK_IDS.songs.morningLight]);
    expect(items.map((item) => item.eventKey)).toEqual(['Am', 'G']);
    expect(items.every((item) => item.moment === null && item.momentName === null)).toBe(true);
    expect(new Set(items.map((item) => item.itemKey)).size).toBe(2);
    expect(result.current.isDirty).toBe(true);
    expect(result.current.notice).toBe('reused');
    expect((await mock.client.setlists.get(event.id)).draft.items).toEqual([]);

    await act(() => result.current.save());
    expect((await mock.client.setlists.get(event.id)).draft.items).toEqual(items);
  });

  it('leaves the playlist as it was', async () => {
    const { mock, playlist, result } = await emptyRehearsal();

    await act(() => result.current.reuseFromPlaylist(playlist.id));

    expect(await mock.client.playlists.get(playlist.id)).toMatchObject({ revision: 2 });
  });

  it('refuses an empty playlist', async () => {
    const { mock, result } = await emptyRehearsal();
    const empty = await mock.client.playlists.create({ name: 'Vazia' });

    await act(() => result.current.reuseFromPlaylist(empty.id));

    expect(result.current.failure).toMatchObject({
      kind: 'validation',
      message: 'empty-source-setlist',
    });
    expect(result.current.isDirty).toBe(false);
  });

  it('does nothing once the repertoire has songs', async () => {
    const { playlist, result } = await emptyRehearsal();
    await act(() => result.current.reuseFromPlaylist(playlist.id));
    const copied = result.current.draft;

    await act(() => result.current.reuseFromPlaylist(playlist.id));

    expect(result.current.draft).toEqual(copied);
  });
});
