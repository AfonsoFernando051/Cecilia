import { MOCK_IDS } from '@missa/api-client/mock';
import { themes } from '@missa/design-tokens';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { fakeApi, realEvent, realMinistry } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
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

  it('says there is no event of the chosen type and clears the filter back to all', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await renderApp(<EventsScreen />);
    await screen.findByLabelText(/^Ensaio geral,/);

    await fireEvent.press(screen.getByLabelText('Tipo: Todos'));
    await fireEvent.press(screen.getByText('Resenha/Fraternidade'));

    expect(screen.getByText('Nenhum evento do tipo Resenha/Fraternidade')).toBeTruthy();
    expect(screen.queryByText('Nenhum evento agendado')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtro' }));

    expect(await screen.findByLabelText(/^Ensaio geral,/)).toBeTruthy();
    // O botão some com o estado vazio: o leitor de tela volta ao filtro.
    await waitFor(() => expect(announce).toHaveBeenCalledWith(expect.anything(), 'focus'));
    const [target] = announce.mock.calls.at(-1) ?? [];
    expect((target as { props?: { accessibilityLabel?: string } }).props?.accessibilityLabel).toBe(
      'Tipo: Todos',
    );
    announce.mockRestore();
  });

  it('says only past events of the type remain, and still offers to clear the filter', async () => {
    await renderApp(<EventsScreen />, {
      setup: async (mock) => {
        await mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'retreat',
          title: 'Retiro de teste já encerrado',
          startsAt: '2026-11-20T22:00:00.000Z',
          endDate: '2026-11-22',
          endTime: '16:00',
          timezone: 'America/Sao_Paulo',
          location: 'Casa de retiro (fictícia)',
        });
      },
    });
    await screen.findByLabelText(/^Ensaio geral,/);

    await fireEvent.press(screen.getByLabelText('Tipo: Todos'));
    await fireEvent.press(screen.getByText('Retiro'));

    expect(screen.getByText('Nenhum evento agendado do tipo Retiro')).toBeTruthy();
    expect(screen.getByLabelText(/^Retiro de teste já encerrado,/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Limpar filtro' })).toBeTruthy();
  });

  it('keeps the general empty state, with no filter to clear, when there are no events', async () => {
    await renderRealApp(<EventsScreen />, {
      send: fakeApi({ 'GET /ministries/m1/events': { status: 200, body: [] } }),
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(screen.getByText('Crie o próximo evento para montar o repertório.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Limpar filtro' })).toBeNull();
  });

  it('offers the type filter only when there is more than one type to choose', async () => {
    await renderRealApp(<EventsScreen />, {
      send: fakeApi({ 'GET /ministries/m1/events': { status: 200, body: [realEvent] } }),
    });

    expect(await screen.findByText(realEvent.title)).toBeTruthy();
    expect(screen.queryByLabelText(/^Tipo/)).toBeNull();
  });

  it('tells who cannot create events that they appear when the coordination creates them', async () => {
    const ministry = {
      ministry: realMinistry,
      roleName: 'Músicos',
      capabilities: [],
      memberCount: 3,
    };
    await renderRealApp(<EventsScreen />, {
      send: fakeApi({
        'GET /ministries': { status: 200, body: [ministry] },
        'GET /ministries/m1/events': { status: 200, body: [] },
      }),
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(
      screen.getByText('Quando a coordenação criar um evento, ele aparece aqui.'),
    ).toBeTruthy();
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
    expect(row).toHaveStyle({ borderColor: themes.cecilia.light.primary });
    expect(screen.getAllByLabelText(/6 de dezembro/)).toHaveLength(1);
  });
});
