import type { MockApiClient } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import {
  LIBRARY_SELECTION_SIZE,
  useFellowshipGenres,
  useLibraryDiscovery,
  useMassMoments,
} from './use-library-discovery';

/** A primeira página da missa vem cortada: sobra uma música, sem os demais momentos. */
function cutTheMassPage(mock: MockApiClient) {
  const { songs } = mock.client;
  const search = songs.search.bind(songs);
  songs.search = async (input) => {
    const found = await search(input);
    return input.pageSize === 100 ? { ...found, items: found.items.slice(0, 1) } : found;
  };
}

describe('useMassMoments', () => {
  it('names only the Mass moments that have songs, in the order of the Mass', async () => {
    const { result } = await renderCoreHook(() => useMassMoments());

    await waitFor(() => expect(result.current.moments).toContain('offertory'));
    // O catálogo fictício não tem música para o Salmo.
    expect(result.current.moments).not.toContain('psalm');
    expect(result.current.moments.indexOf('offertory')).toBeLessThan(
      result.current.moments.indexOf('lamb_of_god'),
    );
  });

  it('asks the server about the moments the first page did not show', async () => {
    const { result } = await renderCoreHook(() => useMassMoments(), { setup: cutTheMassPage });

    await waitFor(() => expect(result.current.moments).toContain('offertory'));
    expect(result.current.moments).not.toContain('psalm');
  });
});

describe('useFellowshipGenres', () => {
  it('names only the genres that have songs (BR83)', async () => {
    const { result } = await renderCoreHook(() => useFellowshipGenres());

    await waitFor(() => expect(result.current).toEqual(['mpb']));
  });
});

describe('useLibraryDiscovery', () => {
  it('counts the catalog and selects the first songs of the Mass and of the Adoration', async () => {
    const { result } = await renderCoreHook(() => useLibraryDiscovery());

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.total).toBe(20);
    expect(result.current.mass?.items.length).toBeGreaterThan(0);
    expect(result.current.adoration?.items).toHaveLength(5);
    expect(result.current.moments).toContain('offertory');
    expect(result.current.error).toBeUndefined();
  });

  it('selects a few songs at a time', () => {
    expect(LIBRARY_SELECTION_SIZE).toBe(5);
  });

  it('reports a failure and asks again', async () => {
    const { result } = await renderCoreHook(() => useLibraryDiscovery(), {
      setup: (mock) => mock.controls.set({ failNext: 'server' }),
    });

    await waitFor(() => expect(result.current.error).toBeDefined());
    act(() => result.current.retry());

    await waitFor(() => expect(result.current.error).toBeUndefined());
    expect(result.current.total).toBe(20);
  });
});
