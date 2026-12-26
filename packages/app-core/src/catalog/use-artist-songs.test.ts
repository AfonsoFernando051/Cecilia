import { MOCK_IDS } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { NO_FILTERS, type LibraryFilters } from './library-filters';
import { useArtistSongs } from './use-artist-songs';

const { artists } = MOCK_IDS;
const songsOf = async (artistId: string, filters: Partial<LibraryFilters> = {}) =>
  (await renderCoreHook(() => useArtistSongs(artistId, { ...NO_FILTERS, ...filters }))).result;
type Found = Awaited<ReturnType<typeof songsOf>>;
const titles = (found: Found) => found.current.results.data?.items.map(({ title }) => title);

describe('useArtistSongs', () => {
  it('lists the songs of the artist, ten at a time', async () => {
    const found = await songsOf(artists.group);

    await waitFor(() => expect(titles(found)).toHaveLength(10));
    expect(found.current.artist.data?.name).toBe('Grupo Exemplo (fictício)');
    expect(found.current.totalPages).toBe(2);
    expect(found.current.pastTheEnd).toBe(false);
  });

  it('narrows them by the trimmed text', async () => {
    const found = await songsOf(artists.group, { query: ' pao ' });

    await waitFor(() => expect(titles(found)).toEqual(['Pão e Vinho']));
    expect(found.current.totalPages).toBe(1);
  });

  it('narrows them by the category and the moment, never leaving the artist', async () => {
    const found = await songsOf(artists.choir, { theme: 'mass', moment: 'gloria' });
    await waitFor(() => expect(titles(found)).toEqual(['Glória de Exemplo']));

    const elsewhere = await songsOf(artists.choir, { theme: 'mass', moment: 'entrance' });
    await waitFor(() => expect(titles(elsewhere)).toEqual([]));
  });

  it('tells when the page asked for is past the last one', async () => {
    const found = await songsOf(artists.group, { page: 9 });

    await waitFor(() => expect(found.current.pastTheEnd).toBe(true));
  });
});
