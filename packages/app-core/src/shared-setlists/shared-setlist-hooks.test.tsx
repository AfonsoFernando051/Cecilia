import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSetlistEditor } from '../setlists/use-setlist-editor';
import { renderWrapper } from '../test/wrapper';
import { useApplySharedSetlist } from './use-apply-shared-setlist';
import { useSaveSharedAsPlaylist } from './use-save-shared-as-playlist';
import { useSetlistShare } from './use-setlist-share';
import { useSharedPlayableSetlist } from './use-shared-playable-setlist';
import { useSharedSetlist } from './use-shared-setlist';

const { events, users, ministries } = MOCK_IDS;
const UNKNOWN = 'Zzz123_-Zzz123_-Zzz123_-Zzz123_-';

async function demo(userId: string) {
  const mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(userId);
  return mock;
}

/** Carla publica o repertório da missa jovem e gera um link. */
async function sharedYouthMass(): Promise<{ mock: MockApiClient; code: string }> {
  const mock = await demo(users.carla);
  const { code } = await mock.client.sharing.create(events.youthMass);
  await mock.controls.signInAs(users.bruno);
  return { mock, code };
}

describe('useSetlistShare (BR40)', () => {
  it('shows each new link once and stops all of them together', async () => {
    const mock = await demo(users.carla);
    const { result } = renderHook(() => useSetlistShare(events.youthMass), {
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.status?.canShare).toBe(true));
    expect(result.current.status?.activeLinks).toBe(0);

    await act(() => result.current.create());

    expect(result.current.code).toMatch(/^[A-Za-z0-9_-]{32}$/);
    await waitFor(() => expect(result.current.status?.activeLinks).toBe(1));

    await act(() => result.current.stop());

    expect(result.current.code).toBeNull();
    await waitFor(() => expect(result.current.status?.activeLinks).toBe(0));
    expect(result.current.failure).toBeNull();
  });

  it('keeps the refusal of an event without a publication', async () => {
    const mock = await demo(users.ana);
    const { result } = renderHook(() => useSetlistShare(events.nextSundayMass), {
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.status).toBeDefined());

    await act(() => result.current.create());

    expect(result.current.code).toBeNull();
    expect(result.current.failure).toMatchObject({ kind: 'conflict', message: 'not-published' });
  });
});

describe('opening a shared repertoire (BR40)', () => {
  it('reads it for an account outside the ministry', async () => {
    const { mock, code } = await sharedYouthMass();
    const { result } = renderHook(() => useSharedSetlist(code), { wrapper: renderWrapper(mock) });

    await waitFor(() => expect(result.current.data).toBeDefined());

    expect(result.current.data?.event.title).toBe('Missa jovem');
    expect(result.current.data?.items.map((item) => item.songId)).toEqual([
      'song-gathered-table',
      'song-gratitude',
    ]);
  });

  it('does not ask the server without a code', async () => {
    const mock = await demo(users.bruno);
    const { result } = renderHook(() => useSharedSetlist(''), { wrapper: renderWrapper(mock) });

    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.error).toBeNull();
  });

  it('plays it in musician mode from the server, with nothing kept on the device', async () => {
    const { mock, code } = await sharedYouthMass();
    const { result } = renderHook(() => useSharedPlayableSetlist(code), {
      wrapper: renderWrapper(mock),
    });

    await waitFor(() => expect(result.current.status).toBe('ready'));

    if (result.current.status !== 'ready') throw new Error('não abriu');
    expect(result.current.source).toBe('online');
    expect(result.current.updateAvailable).toBe(false);
    expect(result.current.revision.manifest.eventTitle).toBe('Missa jovem');
    expect(result.current.revision.manifest.items.map((item) => item.eventKey)).toEqual(['C', 'G']);
    const first = result.current.revision.manifest.items[0];
    expect(result.current.revision.payloads[first?.songVersionId ?? '']).toBeTruthy();
  });

  it('tells a link that does not open apart from a failure', async () => {
    const mock = await demo(users.bruno);
    const { result } = renderHook(() => useSharedPlayableSetlist(UNKNOWN), {
      wrapper: renderWrapper(mock),
    });

    await waitFor(() => expect(result.current.status).toBe('not-published'));
  });
});

describe('integrating a shared repertoire (BR40)', () => {
  it('saves it as a playlist named after the event, each song once', async () => {
    const { mock, code } = await sharedYouthMass();
    const shared = await mock.client.sharing.open(code);
    const { result } = renderHook(() => useSaveSharedAsPlaylist(), {
      wrapper: renderWrapper(mock),
    });

    const saved = await act(() => result.current.save(shared));

    expect(saved).toMatchObject({ name: 'Missa jovem' });
    const playlist = await mock.client.playlists.get(saved?.id ?? '');
    expect(playlist.songs.map((song) => song.songId)).toEqual([
      'song-gathered-table',
      'song-gratitude',
    ]);
  });

  it('copies it into an empty draft of the same type, in the shared keys and moments', async () => {
    const { mock, code } = await sharedYouthMass();
    await mock.controls.signInAs(users.ana);
    const target = await mock.client.events.create({
      ministryId: ministries.parish,
      type: 'mass',
      title: 'Missa das 19h',
      startsAt: '2027-01-10T22:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Matriz (fictícia)',
    });
    const { result } = renderHook(() => useSetlistEditor(target.id), {
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.canReuse).toBe(true));

    await act(() => result.current.reuseFromShared(code, 'mass'));

    const items = result.current.draft.items;
    expect(items.map((item) => [item.songId, item.moment, item.eventKey])).toEqual([
      ['song-gathered-table', 'entrance', 'C'],
      ['song-gratitude', 'thanksgiving', 'G'],
    ]);
    expect(items.map((item) => item.itemKey)).not.toContain('ym-1');
    expect(result.current.notice).toBe('reused');
    expect(result.current.isDirty).toBe(true);
  });

  it('refuses to copy into an event of another type', async () => {
    const { mock, code } = await sharedYouthMass();
    await mock.controls.signInAs(users.ana);
    const target = await mock.client.events.create({
      ministryId: ministries.parish,
      type: 'rehearsal',
      title: 'Ensaio',
      startsAt: '2027-01-09T22:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Salão (fictício)',
    });
    const { result } = renderHook(() => useSetlistEditor(target.id), {
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.canReuse).toBe(true));

    await act(() => result.current.reuseFromShared(code, 'rehearsal'));

    expect(result.current.draft.items).toEqual([]);
    expect(result.current.failure).toMatchObject({
      kind: 'validation',
      message: 'shared-type-mismatch',
    });
  });
});

describe('useApplySharedSetlist (BR40)', () => {
  it('copies the shared repertoire once into the event created from the link', async () => {
    const { mock, code } = await sharedYouthMass();
    await mock.controls.signInAs(users.ana);
    const target = await mock.client.events.create({
      ministryId: ministries.parish,
      type: 'mass',
      title: 'Missa jovem',
      startsAt: '2027-01-10T22:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Matriz (fictícia)',
    });
    const { result, rerender } = renderHook(
      () => {
        const editor = useSetlistEditor(target.id);
        useApplySharedSetlist(editor, 'mass', code);
        return editor;
      },
      { wrapper: renderWrapper(mock) },
    );

    await waitFor(() => expect(result.current.draft.items).toHaveLength(2));
    await act(() => result.current.discard());
    rerender();

    expect(result.current.draft.items).toEqual([]);
  });
});
