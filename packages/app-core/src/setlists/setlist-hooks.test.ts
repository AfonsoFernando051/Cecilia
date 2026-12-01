import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useCreateItemKey } from './use-create-item-key';
import { useSetlistEditor } from './use-setlist-editor';
import { useSongDetails } from './use-song-details';

const { events, songs } = MOCK_IDS;

async function openEditor() {
  const view = await renderCoreHook(() => useSetlistEditor(events.sundayMass));
  await waitFor(() => expect(view.result.current.server).toBeDefined());
  return view;
}

describe('useSetlistEditor saving and publishing', () => {
  it('saves the draft and reports it', async () => {
    const { result } = await openEditor();
    act(() => result.current.dispatch({ type: 'remove', itemKey: 'sm-1' }));
    expect(result.current.isDirty).toBe(true);

    await act(() => result.current.save());

    await waitFor(() => expect(result.current.notice).toBe('saved'));
    expect(result.current.isDirty).toBe(false);
    expect(result.current.draft.items).toHaveLength(7);
  });

  it('publishes the pending draft', async () => {
    const { result } = await openEditor();

    await act(() => result.current.publish('chave-1'));

    await waitFor(() => expect(result.current.server?.published?.number).toBe(2));
    expect(result.current.publicationOutdated).toBe(false);
  });

  it('keeps the failure and discards on request', async () => {
    const { result, mock } = await openEditor();
    act(() => result.current.dispatch({ type: 'remove', itemKey: 'sm-1' }));
    mock.controls.set({ failNext: 'conflict' });
    await act(() => result.current.save());
    expect(result.current.failure).toBeTruthy();

    await act(() => result.current.discard());

    await waitFor(() => expect(result.current.draft.items).toHaveLength(8));
    expect(result.current.failure).toBeNull();
  });
});

describe('useSongDetails', () => {
  it('loads songs and flags withdrawn or unknown ones', async () => {
    const { result } = await renderCoreHook(() =>
      useSongDetails([songs.morningLight, 'unknown', songs.morningLight]),
    );

    await waitFor(() => expect(result.current(songs.morningLight).status).toBe('ready'));
    await waitFor(() => expect(result.current('unknown').status).toBe('unavailable'));
    expect(result.current('never-requested').status).toBe('loading');
  });
});

describe('useCreateItemKey', () => {
  it('builds item keys from the injected identifier generator', async () => {
    const { result } = await renderCoreHook(useCreateItemKey);

    expect(result.current()).toBe('item-id-1');
    expect(result.current()).toBe('item-id-2');
  });
});
