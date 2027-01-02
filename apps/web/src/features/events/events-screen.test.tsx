import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeApi, realEvent, realMinistry } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { EventsScreen } from './events-screen';

describe('EventsScreen', () => {
  it('lists upcoming events with type and cancellation state', async () => {
    await renderApp(<EventsScreen />);

    const list = await screen.findByRole('list', { name: 'Próximos eventos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(within(list).getByText('Cancelado')).toBeTruthy();
  });

  it('shows the days of a retreat on its calendar page', async () => {
    await renderApp(<EventsScreen />, {
      setup: (mock) =>
        mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'retreat',
          title: 'Retiro de Advento',
          startsAt: '2026-12-18T11:00:00.000Z',
          endDate: '2026-12-20',
          endTime: '16:00',
          timezone: 'America/Sao_Paulo',
          location: 'Casa de retiros (fictícia)',
        }),
    });

    const list = await screen.findByRole('list', { name: 'Próximos eventos' });
    const retreat = within(list)
      .getAllByRole('listitem')
      .find((item) => item.textContent?.includes('Retiro de Advento'));
    expect(within(retreat as HTMLElement).getByText('18–20')).toBeTruthy();
    expect(within(retreat as HTMLElement).getByText('sex–dom')).toBeTruthy();
    expect(
      within(retreat as HTMLElement).getByRole('link', {
        name: /Sexta-feira, 18 de dezembro a domingo, 20 de dezembro/,
      }),
    ).toBeTruthy();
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

  it('says there is no event of the chosen type and clears the filter back to all', async () => {
    const user = userEvent.setup();
    await renderApp(<EventsScreen />);
    await screen.findByRole('list', { name: 'Próximos eventos' });

    await user.selectOptions(screen.getByLabelText('Tipo'), 'fellowship');

    expect(screen.getByText('Nenhum evento do tipo Resenha/Fraternidade')).toBeTruthy();
    expect(screen.queryByText('Nenhum evento agendado')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Limpar filtro' }));

    const filter = screen.getByLabelText('Tipo');
    expect((filter as HTMLSelectElement).value).toBe('all');
    // O botão some com o estado vazio: o foco volta ao filtro, e não ao começo da página.
    expect(document.activeElement).toBe(filter);
    const list = screen.getByRole('list', { name: 'Próximos eventos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
  });

  it('says only past events of the type remain, and still offers to clear the filter', async () => {
    const user = userEvent.setup();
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
    await screen.findByRole('list', { name: 'Próximos eventos' });

    await user.selectOptions(screen.getByLabelText('Tipo'), 'retreat');

    expect(screen.getByText('Nenhum evento agendado do tipo Retiro')).toBeTruthy();
    const past = screen.getByRole('list', { name: 'Eventos anteriores' });
    expect(within(past).getByText('Retiro de teste já encerrado')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Limpar filtro' })).toBeTruthy();
  });

  it('keeps the general empty state, with no filter to clear, when there are no events', async () => {
    renderRealApp(<EventsScreen />, {
      send: fakeApi({ 'GET /ministries/m1/events': { status: 200, body: [] } }),
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(screen.getByText('Crie o próximo evento para montar o repertório.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Limpar filtro' })).toBeNull();
  });

  it('offers the type filter only when there is more than one type to choose', async () => {
    renderRealApp(<EventsScreen />, {
      send: fakeApi({ 'GET /ministries/m1/events': { status: 200, body: [realEvent] } }),
    });

    expect(await screen.findByText(realEvent.title)).toBeTruthy();
    expect(screen.queryByLabelText('Tipo')).toBeNull();
  });

  it('tells who cannot create events that they appear when the coordination creates them', async () => {
    const ministry = {
      ministry: realMinistry,
      roleName: 'Músicos',
      capabilities: [],
      memberCount: 3,
    };
    renderRealApp(<EventsScreen />, {
      send: fakeApi({
        'GET /ministries': { status: 200, body: [ministry] },
        'GET /ministries/m1/events': { status: 200, body: [] },
      }),
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(
      screen.getByText('Quando a coordenação criar um evento, ele aparece aqui.'),
    ).toBeTruthy();
    expect(screen.queryByText(/crie/i)).toBeNull();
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
    expect(within(now).getAllByRole('listitem')).toHaveLength(1);
    // O ensaio de 3 de dezembro ninguém finalizou: passou sozinho para os anteriores (BR18).
    const past = screen.getByRole('list', { name: 'Eventos anteriores' });
    expect(within(past).getByRole('link', { name: /3 de dezembro.*Ensaio geral/ })).toBeTruthy();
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
