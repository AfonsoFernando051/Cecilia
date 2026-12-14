/** Com mais músicas de missa do que cabem numa página, nenhum momento com música fica de fora. */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { LibraryScreen } from './library-screen';

describe('Mass moments of a catalog larger than one page', () => {
  it('asks the server about the moments the first page did not show', async () => {
    setLocation('/songs');
    await renderApp(<LibraryScreen />, {
      setup: async (mock) => {
        const { songs } = mock.client;
        const search = songs.search.bind(songs);
        // A primeira página da missa vem cortada: sobra uma música, sem os demais momentos.
        songs.search = async (input) => {
          const found = await search(input);
          return input.pageSize === 100 ? { ...found, items: found.items.slice(0, 1) } : found;
        };
      },
    });

    const moments = within(await screen.findByRole('list', { name: 'Momentos da missa' }));
    expect(await moments.findByRole('link', { name: 'Ofertório' })).toBeTruthy();
    expect(moments.queryByRole('link', { name: 'Cordeiro' })).toBeNull();
  });
});
