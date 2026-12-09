import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useArtistSuggestions } from './use-artist-suggestions';

describe('useArtistSuggestions', () => {
  it('suggests the registered artists whose name contains what was typed', async () => {
    const { result } = await renderCoreHook(() => useArtistSuggestions('CORO'));

    await waitFor(() => expect(result.current).toEqual(['Coro Exemplo (fictício)']));
  });

  it('suggests nothing before something is typed', async () => {
    const { result } = await renderCoreHook(() => useArtistSuggestions('   '));

    expect(result.current).toEqual([]);
  });

  it('does not suggest the name that is already complete, in any case or accent', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useArtistSuggestions('coro exemplo (fictício)'),
    );

    await waitFor(() => expect(result.current).toEqual([]));
    expect((await mock.client.songs.artists({ query: 'coro', page: 1, pageSize: 5 })).total).toBe(
      1,
    );
  });

  it('suggests only a few names at a time', async () => {
    const { result } = await renderCoreHook(() => useArtistSuggestions('e'));

    await waitFor(() => expect(result.current.length).toBeGreaterThan(0));
    expect(result.current.length).toBeLessThanOrEqual(5);
  });
});
