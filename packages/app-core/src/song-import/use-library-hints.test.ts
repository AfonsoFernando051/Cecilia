import { MOCK_IDS } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useArtistGenres, useSameTitleSongs } from './use-library-hints';

const publish =
  (title: string, artist: string, genres: readonly ('rock' | 'mpb')[]) =>
  async (mock: Awaited<ReturnType<typeof renderCoreHook>>['mock']) => {
    const { id } = await mock.client.songs.submit({
      title,
      artists: [artist],
      chordPro: '[G]Luz',
      originalKey: 'G',
      moments: [],
      themes: ['fellowship'],
      genres,
    });
    const { pending } = await mock.client.moderation.get(id);
    await mock.client.moderation.review(id, pending?.id ?? '', { kind: 'approve' });
  };
const userId = MOCK_IDS.users.carla;

describe('useSameTitleSongs', () => {
  it('finds the songs of the Library with the very same title', async () => {
    const { result } = await renderCoreHook(() => useSameTitleSongs('CANCAO do teste'), {
      userId,
      setup: async (mock) => {
        await publish('Canção do Teste', 'Banda Exemplo', [])(mock);
        await publish('Canção do Teste Dois', 'Banda Exemplo', [])(mock);
      },
    });

    await waitFor(() =>
      expect(result.current.map(({ title }) => title)).toEqual(['Canção do Teste']),
    );
  });
});

describe('useArtistGenres', () => {
  it('repeats the genres that the other songs of the artist have', async () => {
    const { result } = await renderCoreHook(() => useArtistGenres(['banda exemplo'], true), {
      userId,
      setup: async (mock) => {
        await publish('Uma', 'Banda Exemplo', ['rock'])(mock);
        await publish('Duas', 'Banda Exemplo Cover', ['mpb'])(mock);
      },
    });

    await waitFor(() => expect(result.current).toEqual(['rock']));
  });
});
