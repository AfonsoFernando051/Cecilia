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
});
