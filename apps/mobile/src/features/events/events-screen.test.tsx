import { themes } from '@missa/design-tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { EventsScreen } from './events-screen';

describe('EventsScreen', () => {
  it('lists upcoming events and marks cancellations', async () => {
    await renderApp(<EventsScreen />);

    expect(await screen.findByLabelText(/^Missa da noite,.*Cancelado/)).toBeTruthy();
    expect(screen.getByLabelText(/^Ensaio geral,/)).toBeTruthy();
  });

  it('filters by type', async () => {
    await renderApp(<EventsScreen />);
    await screen.findByLabelText(/^Ensaio geral,/);

    await fireEvent.press(screen.getByLabelText('Tipo: Todos'));
    await fireEvent.press(screen.getByText('Ensaio'));

    expect(screen.queryByLabelText(/^Missa da noite,/)).toBeNull();
    expect(screen.getByLabelText(/^Ensaio geral,/)).toBeTruthy();
  });

  it('shows the offline state with retry', async () => {
    const { mock } = await renderApp(<EventsScreen />, {
      setup: async (m) => m.controls.set({ offline: true }),
    });
    expect(await screen.findByText('Sem conexão')).toBeTruthy();

    mock.controls.set({ offline: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByLabelText(/^Ensaio geral,/)).toBeTruthy();
  });
  it('puts the event happening now in its own highlighted group', async () => {
    await renderApp(<EventsScreen />, { clock: () => new Date('2026-12-06T13:30:00.000Z') });

    const row = await screen.findByLabelText(/^Missa das 10h,.*6 de dezembro.*Em andamento$/);
    expect(screen.getByText('Em andamento')).toBeTruthy();
    expect(row).toHaveStyle({ borderColor: themes.orange.light.primary });
    expect(screen.getAllByLabelText(/6 de dezembro/)).toHaveLength(1);
  });
});
