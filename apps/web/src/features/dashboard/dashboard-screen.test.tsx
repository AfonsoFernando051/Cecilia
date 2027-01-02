import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { publishSongsIn, signedInMock, weekendMass } from '../../test/weekend-mass';
import { AppShell } from '../shell/app-shell';
import { DashboardScreen } from './dashboard-screen';

const DURING_THE_MASS = () => new Date('2026-12-06T13:30:00.000Z');

const newMinistry = async ({ client }: MockApiClient) => {
  await client.session.signUp({
    displayName: 'Nova Pessoa',
    email: 'n@exemplo.invalid',
    password: '12345678',
  });
  await client.ministries.create({ name: 'Novo' });
};

const featured = (name: string) => screen.findByRole('region', { name });

describe('DashboardScreen', () => {
  it('greets the user', async () => {
    await renderApp(<DashboardScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeTruthy();
  });

  it('features the next event with its date, time, type and place', async () => {
    await renderApp(<DashboardScreen />);

    const card = await featured('Próximo evento');
    expect(within(card).getByRole('heading', { name: 'Ensaio geral' })).toBeTruthy();
    expect(within(card).getByText('Quinta-feira, 3 de dezembro')).toBeTruthy();
    expect(within(card).getByText('19:00')).toBeTruthy();
    expect(within(card).getByText('Ensaio')).toBeTruthy();
    expect(within(card).getByText('Salão paroquial (fictício)')).toBeTruthy();
    const open = within(card).getByRole('link', { name: 'Abrir evento Ensaio geral' });
    expect(open.getAttribute('href')).toBe(`/events/${MOCK_IDS.events.rehearsal}`);
  });

  it('lists the following events once each, without the featured and the cancelled ones', async () => {
    await renderApp(<DashboardScreen />);

    const agenda = await screen.findByRole('list', { name: 'Agenda a seguir' });
    expect(within(agenda).getAllByRole('link', { name: /Missa das 10h/ }).length).toBeGreaterThan(
      1,
    );
    expect(within(agenda).queryByText('Ensaio geral')).toBeNull();
    expect(within(agenda).queryByText('Missa da noite')).toBeNull();
    expect(within(agenda).queryByText('Missa jovem')).toBeNull();
    expect(screen.getAllByText('Ensaio geral')).toHaveLength(1);
  });

  it('leads to all the events', async () => {
    await renderApp(<DashboardScreen />);

    const all = await screen.findByRole('link', { name: 'Ver todos os eventos' });

    expect(all.getAttribute('href')).toBe('/events');
  });

  it('features what is happening now and keeps the other events in progress', async () => {
    await renderApp(<DashboardScreen />, {
      clock: DURING_THE_MASS,
      setup: (mock) =>
        mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'rehearsal',
          title: 'Ensaio da manhã',
          startsAt: '2026-12-06T11:00:00.000Z',
          endDate: null,
          endTime: null,
          timezone: 'America/Sao_Paulo',
          location: 'Salão paroquial (fictício)',
        }),
    });

    const card = await featured('Em andamento');
    expect(within(card).getByRole('heading', { name: 'Missa das 10h' })).toBeTruthy();
    const others = screen.getByRole('list', { name: 'Também em andamento' });
    expect(within(others).getByRole('link', { name: /Ensaio da manhã/ })).toBeTruthy();
    // O ensaio de 3 de dezembro ninguém finalizou: saiu na virada do dia (BR18).
    expect(screen.queryByRole('link', { name: /Ensaio geral/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Próximo evento' })).toBeNull();
  });

  it('offers the musician mode of a published setlist', async () => {
    await renderApp(<DashboardScreen />, {
      clock: DURING_THE_MASS,
    });

    const card = await featured('Em andamento');
    const musician = await within(card).findByRole('link', { name: 'Abrir modo músico' });

    expect(musician.getAttribute('href')).toBe(`/play/${MOCK_IDS.events.sundayMass}`);
  });

  it('finds the setlist of an event by any of its dates (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock, {
      startsAt: '2026-11-30T09:00:00.000Z',
      otherDates: [{ startsAt: '2026-11-30T11:00:00.000Z', endDate: null, endTime: null }],
    });
    await publishSongsIn(mock, saturday);
    await renderApp(<DashboardScreen />, { mock });

    const card = await featured('Em andamento');
    const musician = await within(card).findByRole('link', { name: 'Abrir modo músico' });

    expect(musician.getAttribute('href')).toBe(`/play/${saturday.id}?event=${sunday.id}`);
  });

  it('does not offer the musician mode before the setlist is published', async () => {
    await renderApp(<DashboardScreen />);

    const card = await featured('Próximo evento');
    await screen.findByRole('list', { name: 'Agenda a seguir' });

    expect(within(card).queryByRole('link', { name: 'Abrir modo músico' })).toBeNull();
  });

  it('offers a new event next to the featured one', async () => {
    await renderApp(<DashboardScreen />);

    await featured('Próximo evento');
    const create = screen.getByRole('link', { name: 'Novo evento' });
    expect(create.getAttribute('href')).toBe('/events/new');
    expect(screen.getByRole('link', { name: 'Contribuir com cifra' })).toBeTruthy();
  });

  it('hides creation from members without permission', async () => {
    await renderApp(<DashboardScreen />, { userId: MOCK_IDS.users.bruno });

    await featured('Próximo evento');
    expect(screen.queryByRole('link', { name: 'Novo evento' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Criar evento' })).toBeNull();
  });

  it('tells the role without repeating the ministry that the selector shows', async () => {
    await renderApp(<DashboardScreen />);

    await featured('Próximo evento');
    expect(screen.getByText(/^Seu papel: /)).toBeTruthy();
    expect(screen.queryByText(/Ministério de Música Exemplo/)).toBeNull();
  });

  it('makes creating the only call to create when there are no events', async () => {
    await renderApp(<DashboardScreen />, { userId: null, setup: newMinistry });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Criar evento' }).getAttribute('href')).toBe(
      '/events/new',
    );
    expect(screen.queryByRole('link', { name: 'Novo evento' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver todos os eventos' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Próximo evento' })).toBeNull();
  });

  it('tells a failure apart from an empty agenda and offers to retry', async () => {
    const user = userEvent.setup();
    let failing = true;
    await renderApp(<DashboardScreen />, {
      setup: async ({ client }) => {
        const list = client.events.list.bind(client.events);
        client.events.list = async (ministryId) => {
          if (failing) throw new ApiError('server');
          return list(ministryId);
        };
      },
    });

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 });
    expect(screen.queryByText('Nenhum evento agendado')).toBeNull();
    failing = false;
    await user.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));

    expect(await featured('Próximo evento')).toBeTruthy();
  });

  it('offers the shortcuts with their names', async () => {
    await renderApp(<DashboardScreen />);

    const shortcuts = await screen.findByRole('navigation', { name: 'Atalhos' });

    expect(
      within(shortcuts)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Calendário litúrgico', '/calendar'],
      ['Buscar músicas', '/songs'],
      ['Downloads', '/downloads'],
      ['Afinador', '/tuner'],
      ['Metrônomo', '/metronome'],
      ['Treino vocal', '/vocal'],
    ]);
  });

  it('opens the manual from the start screen', async () => {
    await renderApp(<DashboardScreen />);

    const manual = await screen.findByRole('link', { name: 'Abrir o manual' });
    expect(manual.getAttribute('href')).toBe('/manual');
  });

  describe('while the agenda, which is above the shortcuts, still loads (DEM-122)', () => {
    const never = () => new Promise<never>(() => undefined);
    /** Em telas estreitas a classe os tira da vista e do toque, sem tirar o lugar deles. */
    const waiting = async () =>
      (await screen.findByRole('navigation', { name: 'Atalhos' })).closest(
        '.max-xl\\:invisible',
      ) !== null;

    it('keeps the shortcuts out of reach until the events arrive', async () => {
      await renderApp(<DashboardScreen />, {
        setup: async ({ client }) => void (client.events.list = never),
      });

      expect(await waiting()).toBe(true);
    });

    it('waits too for the button of the musician mode', async () => {
      await renderApp(<DashboardScreen />, {
        setup: async ({ client }) => void (client.setlists.get = never),
      });
      await featured('Próximo evento');

      expect(await waiting()).toBe(true);
    });

    it('gives the shortcuts back once everything arrived', async () => {
      await renderApp(<DashboardScreen />);
      await featured('Próximo evento');

      await waitFor(async () => expect(await waiting()).toBe(false));
    });

    it('gives the shortcuts back when the events cannot be read', async () => {
      await renderApp(<DashboardScreen />, {
        setup: async ({ client }) =>
          void (client.events.list = () => Promise.reject(new ApiError('server'))),
      });
      await screen.findByRole('alert');

      expect(await waiting()).toBe(false);
    });
  });

  it('invites to warm up the voice in the hour before the mass, and not during it', async () => {
    const { unmount } = await renderApp(<DashboardScreen />, {
      clock: () => new Date('2026-12-06T12:40:00.000Z'),
    });

    const suggestion = await featured('Sugestão de aquecimento');
    expect(
      within(suggestion).getByRole('link', { name: 'Começar aquecimento' }).getAttribute('href'),
    ).toMatch(/^\/vocal\/before-event\?event=/);
    unmount();

    await renderApp(<DashboardScreen />, { clock: DURING_THE_MASS });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: 'Sugestão de aquecimento' })).toBeNull();
  });

  it('follows the ministry chosen in the selector', async () => {
    const user = userEvent.setup();
    await renderApp(
      <AppShell>
        <DashboardScreen />
      </AppShell>,
    );
    await featured('Próximo evento');
    const sidebar = screen.getByRole('complementary', { name: 'Barra lateral' });

    await user.selectOptions(
      within(sidebar).getByLabelText('Ministério em uso'),
      MOCK_IDS.ministries.youth,
    );

    expect(await screen.findByRole('heading', { name: 'Missa jovem' })).toBeTruthy();
    expect(screen.queryByText('Ensaio geral')).toBeNull();
  });
});
