import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { DashboardScreen } from './dashboard-screen';

describe('DashboardScreen', () => {
  it('greets the user and lists upcoming events of the active ministry', async () => {
    await renderApp(<DashboardScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeTruthy();
    const list = await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(within(list).getByRole('link', { name: /Ensaio geral/ })).toBeTruthy();
    expect(within(list).queryByText('Missa da noite')).toBeNull();
    expect(within(list).queryByText('Missa jovem')).toBeNull();
  });

  it('offers to create a mass to coordinators', async () => {
    await renderApp(<DashboardScreen />);

    const link = await screen.findByRole('link', { name: 'Novo evento' });
    expect(link.getAttribute('href')).toBe('/events/new');
  });

  it('identifies the group only by the ministry', async () => {
    await renderApp(<DashboardScreen />);

    await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(screen.getByText(/Ministério de Música Exemplo/)).toBeTruthy();
    expect(screen.queryByText(/Comunidade/)).toBeNull();
  });

  it('hides creation from members without permission', async () => {
    await renderApp(<DashboardScreen />, { userId: MOCK_IDS.users.bruno });

    await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(screen.queryByRole('link', { name: 'Novo evento' })).toBeNull();
  });

  it('explains when there are no upcoming events', async () => {
    await renderApp(<DashboardScreen />, {
      userId: null,
      setup: async ({ client }) => {
        await client.session.signUp({
          displayName: 'Nova Pessoa',
          email: 'n@exemplo.invalid',
          password: '12345678',
        });
        await client.ministries.create({ name: 'Novo' });
      },
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
  });
});
