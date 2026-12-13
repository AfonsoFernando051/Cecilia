import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { EventsScreen } from './events-screen';

describe('EventsScreen', () => {
  it('lists upcoming events with type and cancellation state', async () => {
    await renderApp(<EventsScreen />);

    const list = await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(within(list).getByText('Cancelado')).toBeTruthy();
  });

  it('filters by type', async () => {
    const user = userEvent.setup();
    await renderApp(<EventsScreen />);
    await screen.findByRole('list', { name: 'Próximos eventos' });

    await user.selectOptions(screen.getByLabelText('Tipo'), 'rehearsal');

    const list = screen.getByRole('list', { name: 'Próximos eventos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('Ensaio geral')).toBeTruthy();
  });

  it('hides creation without permission', async () => {
    await renderApp(<EventsScreen />, { userId: MOCK_IDS.users.bruno });

    await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(screen.queryByRole('link', { name: 'Novo evento' })).toBeNull();
  });

  it('shows an offline state with retry', async () => {
    await renderApp(<EventsScreen />, { setup: async (m) => m.controls.set({ offline: true }) });

    expect(await screen.findByText('Sem conexão')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
  it('puts the event happening now in its own group, not among the past ones', async () => {
    await renderApp(<EventsScreen />, { clock: () => new Date('2026-12-06T13:30:00.000Z') });

    const now = await screen.findByRole('list', { name: 'Em andamento' });
    expect(screen.getByRole('heading', { name: 'Em andamento' })).toBeTruthy();
    expect(within(now).getByRole('link', { name: /6 de dezembro.*Missa das 10h/ })).toBeTruthy();
    // O ensaio de 3 de dezembro ninguém finalizou: segue em andamento (BR18).
    expect(within(now).getAllByRole('listitem')).toHaveLength(2);
    for (const name of ['Próximos eventos', 'Eventos anteriores']) {
      const list = screen.queryByRole('list', { name });
      expect(list && within(list).queryByRole('link', { name: /6 de dezembro/ })).toBeNull();
    }
  });

  it('has no group for events happening now when there are none', async () => {
    await renderApp(<EventsScreen />);

    await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(screen.queryByRole('heading', { name: 'Em andamento' })).toBeNull();
  });
});
