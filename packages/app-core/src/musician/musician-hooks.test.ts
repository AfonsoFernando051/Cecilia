import { MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDownloads } from '../downloads/downloads';
import { renderCoreHook } from '../test/render-core-hook';
import { useItemIndex } from './use-item-index';
import { usePlayableSetlist } from './use-playable-setlist';

const { events } = MOCK_IDS;

describe('useItemIndex', () => {
  it('starts at the requested item and stays within the edges', () => {
    const { result } = renderHook(() => useItemIndex(3, 2));
    expect(result.current.index).toBe(1);

    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current).toMatchObject({ index: 2, isLast: true });

    act(() => result.current.move(-1));
    act(() => result.current.previous());
    act(() => result.current.previous());
    expect(result.current).toMatchObject({ index: 0, isFirst: true });
  });

  it('clamps an out of range starting item', () => {
    expect(renderHook(() => useItemIndex(2, 99)).result.current.index).toBe(1);
    expect(renderHook(() => useItemIndex(0, 1)).result.current.index).toBe(0);
  });
});

describe('usePlayableSetlist', () => {
  const useBoth = () => ({
    setlist: usePlayableSetlist(events.sundayMass),
    downloads: useDownloads(),
  });

  it('reads from the server and then prefers the downloaded copy', async () => {
    const { result } = await renderCoreHook(useBoth);
    await waitFor(() =>
      expect(result.current.setlist).toMatchObject({ status: 'ready', source: 'online' }),
    );

    await act(() => result.current.downloads.download(events.sundayMass));

    await waitFor(() =>
      expect(result.current.setlist).toMatchObject({ status: 'ready', source: 'local' }),
    );
  });

  it('says when nothing was published', async () => {
    const { result } = await renderCoreHook(() => usePlayableSetlist(events.nextSundayMass));

    await waitFor(() => expect(result.current.status).toBe('not-published'));
  });

  it('fails without network and without a copy', async () => {
    const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
      offline: true,
    });

    await waitFor(() => expect(result.current.status).toBe('error'));
  });
});
