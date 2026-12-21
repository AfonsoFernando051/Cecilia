import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { NO_FILTERS } from './library-filters';
import { useLibraryResults } from './use-library-results';

describe('useLibraryResults', () => {
  it('pages the whole catalog ten songs at a time', async () => {
    const { result } = await renderCoreHook(() => useLibraryResults({ ...NO_FILTERS, all: true }));

    await waitFor(() => expect(result.current.results.data?.items).toHaveLength(10));
    expect(result.current.results.data?.total).toBe(17);
    expect(result.current.totalPages).toBe(2);
    expect(result.current.pastTheEnd).toBe(false);
  });

  it('searches the trimmed text with the category, the moment and the season', async () => {
    const { result } = await renderCoreHook(() =>
      useLibraryResults({ ...NO_FILTERS, query: ' pao ', theme: 'mass', moment: 'offertory' }),
    );

    await waitFor(() =>
      expect(result.current.results.data?.items.map((song) => song.title)).toEqual(['Pão e Vinho']),
    );
    expect(result.current.totalPages).toBe(1);
  });

  it('finds the artists of what is searched', async () => {
    const { result } = await renderCoreHook(() =>
      useLibraryResults({ ...NO_FILTERS, query: 'CORO' }),
    );

    await waitFor(() =>
      expect(result.current.artists.map((artist) => artist.name)).toEqual([
        'Coro Exemplo (fictício)',
      ]),
    );
  });

  it('counts the songs and the artists found, for the choice between them', async () => {
    const { result } = await renderCoreHook(() =>
      useLibraryResults({ ...NO_FILTERS, query: 'exemplo' }),
    );

    await waitFor(() => expect(result.current.artistTotal).toBe(2));
    expect(result.current.results.data?.total).toBe(17);
    expect(result.current.artists).toHaveLength(2);
  });

  it('in Artists, pages the artists and keeps counting the songs', async () => {
    const { result } = await renderCoreHook(() =>
      useLibraryResults({ ...NO_FILTERS, query: 'exemplo', searchIn: 'artists' }),
    );

    await waitFor(() =>
      expect(result.current.artists.map((artist) => artist.name)).toEqual([
        'Coro Exemplo (fictício)',
        'Grupo Exemplo (fictício)',
      ]),
    );
    expect(result.current.totalPages).toBe(1);
    await waitFor(() => expect(result.current.results.data?.total).toBe(17));
  });

  it('finds no artist when nothing is searched', async () => {
    const { result } = await renderCoreHook(() => useLibraryResults({ ...NO_FILTERS, all: true }));

    await waitFor(() => expect(result.current.results.isSuccess).toBe(true));
    expect(result.current.artists).toEqual([]);
  });

  it('says when the page asked for is past the last one', async () => {
    const { result } = await renderCoreHook(() =>
      useLibraryResults({ ...NO_FILTERS, all: true, page: 9 }),
    );

    await waitFor(() => expect(result.current.pastTheEnd).toBe(true));
    expect(result.current.totalPages).toBe(2);
  });
});
