import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { PlaylistsScreen } from './playlists-screen';

describe('PlaylistsScreen (BR33)', () => {
  it('tells there is no playlist yet', async () => {
    await renderApp(<PlaylistsScreen />);

    expect(await screen.findByText('Nenhuma playlist ainda')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Playlists' })).toBeTruthy();
  });

  it('lists the playlists of the account, each linking to its page, with the count of songs', async () => {
    await renderApp(<PlaylistsScreen />, {
      setup: async (mock) => {
        const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
        await mock.client.playlists.addSong(created.id, MOCK_IDS.songs.morningLight);
        await mock.client.playlists.create({ name: 'Adoração' });
      },
    });

    const list = await screen.findByRole('list', { name: 'Suas playlists' });
    const rehearsal = within(list).getByRole('link', { name: /^Ensaio de sábado/ });
    expect(rehearsal.getAttribute('href')).toMatch(/^\/playlists\/.+/);
    expect(within(rehearsal).getByText('1 música')).toBeTruthy();
    expect(within(list).getByRole('link', { name: /Adoração/ })).toBeTruthy();
    expect(within(list).getByText('0 músicas')).toBeTruthy();
  });

  it('plays a playlist straight from the list, in the musician mode', async () => {
    await renderApp(<PlaylistsScreen />, {
      setup: async (mock) => {
        const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
        await mock.client.playlists.addSong(created.id, MOCK_IDS.songs.morningLight);
      },
    });

    const list = await screen.findByRole('list', { name: 'Suas playlists' });
    const play = within(list).getByRole('link', { name: 'Tocar Ensaio de sábado' });
    expect(play.getAttribute('href')).toMatch(/^\/play\/playlist\/.+/);
  });

  it('creates a playlist from a name and shows it in the list', async () => {
    const user = userEvent.setup();
    await renderApp(<PlaylistsScreen />);
    await screen.findByText('Nenhuma playlist ainda');

    await user.click(screen.getByRole('button', { name: 'Nova playlist' }));
    await user.type(screen.getByLabelText('Nome da playlist'), 'Missa de domingo');
    await user.click(screen.getByRole('button', { name: 'Criar playlist' }));

    const list = await screen.findByRole('list', { name: 'Suas playlists' });
    expect(within(list).getByRole('link', { name: /Missa de domingo/ })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Nova playlist' })).toBeNull();
    expect(screen.queryByText('Nenhuma playlist ainda')).toBeNull();
  });

  it('says why a blank name was refused, and keeps what was typed', async () => {
    const user = userEvent.setup();
    await renderApp(<PlaylistsScreen />);
    await screen.findByText('Nenhuma playlist ainda');

    await user.click(screen.getByRole('button', { name: 'Nova playlist' }));
    await user.type(screen.getByLabelText('Nome da playlist'), '   ');
    await user.click(screen.getByRole('button', { name: 'Criar playlist' }));

    expect(screen.getByRole('dialog', { name: 'Nova playlist' })).toBeTruthy();
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      expect.stringContaining('O nome da playlist precisa ter de 1 a 80 caracteres.'),
    );
  });

  it('shows an offline state with retry', async () => {
    await renderApp(<PlaylistsScreen />, {
      setup: async (mock) => mock.controls.set({ offline: true }),
    });

    expect(await screen.findByText('Sem conexão')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
