import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { themes } from '@missa/design-tokens';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { publishSongsIn, signedInMock, weekendMass } from '../../test/weekend-mass';
import { HomeScreen } from './home-screen';

const DURING_THE_MASS = () => new Date('2026-12-06T13:30:00.000Z');

const newMinistry = async ({ client }: MockApiClient) => {
  await client.session.signUp({
    displayName: 'Nova Pessoa',
    email: 'n@exemplo.invalid',
    password: '12345678',
  });
  await client.ministries.create({ name: 'Novo' });
};

const featured = () => screen.findByTestId('home-featured');
const hidden = { includeHiddenElements: true };

describe('HomeScreen', () => {
  it('greets the user', async () => {
    await renderApp(<HomeScreen />);

    expect(await screen.findByRole('header', { name: 'Olá, Ana' })).toBeTruthy();
  });

  it('features the next event with its date, time, type and place', async () => {
    await renderApp(<HomeScreen />);

    const card = await featured();
    expect(within(card).getByRole('header', { name: 'Próximo evento' })).toBeTruthy();
    expect(within(card).getByRole('header', { name: 'Ensaio geral' })).toBeTruthy();
    expect(within(card).getByText('Quinta-feira, 3 de dezembro')).toBeTruthy();
    expect(within(card).getByText('19:00')).toBeTruthy();
    expect(within(card).getByText('Ensaio')).toBeTruthy();
    expect(within(card).getByText('Salão paroquial (fictício)')).toBeTruthy();
    await fireEvent.press(within(card).getByRole('button', { name: 'Abrir evento Ensaio geral' }));

    expect(router.push).toHaveBeenCalledWith(`/events/${MOCK_IDS.events.rehearsal}`);
  });

  it('draws the date as a calendar page that the screen reader skips', async () => {
    await renderApp(<HomeScreen />);

    const card = await featured();
    // A data por extenso fica no cartão; a folhinha é desenho.
    expect(within(card).queryByTestId('calendar-page')).toBeNull();
    const page = within(card).getByTestId('calendar-page', hidden);

    expect(page).toHaveProp('importantForAccessibility', 'no-hide-descendants');
    expect(within(page).getByText('3', hidden)).toBeTruthy();
    expect(within(page).getByText('dez', hidden)).toBeTruthy();
  });

  it('lists the following events once each, without the featured and the cancelled ones', async () => {
    await renderApp(<HomeScreen />);

    const agenda = await screen.findByTestId('home-agenda');
    expect(within(agenda).getAllByLabelText(/^Missa das 10h,/).length).toBeGreaterThan(1);
    expect(within(agenda).queryByLabelText(/^Ensaio geral,/)).toBeNull();
    expect(within(agenda).queryByLabelText(/^Missa da noite,/)).toBeNull();
    expect(within(agenda).queryByLabelText(/^Missa jovem,/)).toBeNull();
    expect(screen.getAllByText('Ensaio geral')).toHaveLength(1);
    await fireEvent.press(within(agenda).getAllByLabelText(/^Missa das 10h,/)[0] as never);
    expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/events\//));
  });

  it('leads to all the events', async () => {
    await renderApp(<HomeScreen />);

    await fireEvent.press(await screen.findByRole('link', { name: 'Ver todos os eventos' }));

    expect(router.push).toHaveBeenCalledWith('/events');
  });

  it('features what is happening now, highlighted, and keeps the other events in progress', async () => {
    await renderApp(<HomeScreen />, {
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

    const card = await featured();
    expect(within(card).getByRole('header', { name: 'Em andamento' })).toBeTruthy();
    expect(within(card).getByRole('header', { name: 'Missa das 10h' })).toBeTruthy();
    expect(card).toHaveStyle({
      borderColor: themes.cecilia.light.primary,
      backgroundColor: themes.cecilia.light.secondary,
    });
    expect(within(card).getByTestId('ribbon', hidden)).toBeTruthy();
    const others = screen.getByTestId('home-ongoing');
    expect(within(others).getByRole('header', { name: 'Também em andamento' })).toBeTruthy();
    expect(within(others).getByLabelText(/^Ensaio da manhã,.*Em andamento$/)).toBeTruthy();
    // O ensaio de 3 de dezembro ninguém finalizou: saiu na virada do dia (BR18).
    expect(screen.queryByLabelText(/^Ensaio geral,/)).toBeNull();
    expect(screen.queryByText('Próximo evento')).toBeNull();
  });

  it('offers the musician mode of a published setlist', async () => {
    await renderApp(<HomeScreen />, { clock: DURING_THE_MASS });

    const card = await featured();
    await fireEvent.press(await within(card).findByRole('button', { name: 'Abrir modo músico' }));

    expect(router.push).toHaveBeenCalledWith(`/play/${MOCK_IDS.events.sundayMass}`);
  });

  it('finds the setlist of an event by any of its dates (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock, {
      startsAt: '2026-11-30T09:00:00.000Z',
      otherDates: [{ startsAt: '2026-11-30T11:00:00.000Z', endDate: null, endTime: null }],
    });
    await publishSongsIn(mock, saturday);
    await renderApp(<HomeScreen />, { mock });

    const card = await featured();
    await fireEvent.press(await within(card).findByRole('button', { name: 'Abrir modo músico' }));

    expect(router.push).toHaveBeenCalledWith(`/play/${saturday.id}`);
  });

  it('does not offer the musician mode before the setlist is published', async () => {
    await renderApp(<HomeScreen />);

    const card = await featured();
    await screen.findByTestId('home-agenda');

    expect(within(card).queryByRole('button', { name: 'Abrir modo músico' })).toBeNull();
  });

  it('offers a new event and the contribution next to the featured one', async () => {
    await renderApp(<HomeScreen />);
    await featured();

    await fireEvent.press(screen.getByRole('button', { name: 'Novo evento' }));
    expect(router.push).toHaveBeenCalledWith('/events/new');
    await fireEvent.press(screen.getByRole('button', { name: 'Contribuir com cifra' }));
    expect(router.push).toHaveBeenCalledWith('/songs/new');
  });

  it('hides creation from musicians', async () => {
    await renderApp(<HomeScreen />, { userId: MOCK_IDS.users.bruno });

    await featured();
    expect(screen.queryByRole('button', { name: 'Novo evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Criar evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Contribuir com cifra' })).toBeNull();
  });

  it('makes creating the only call to create when there are no events', async () => {
    await renderApp(<HomeScreen />, { userId: null, setup: newMinistry });

    expect(await screen.findByRole('header', { name: 'Nenhum evento agendado' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));
    expect(router.push).toHaveBeenCalledWith('/events/new');
    expect(screen.queryByRole('button', { name: 'Novo evento' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver todos os eventos' })).toBeTruthy();
    expect(screen.queryByTestId('home-featured')).toBeNull();
  });

  it('tells a failure apart from an empty agenda and offers to retry', async () => {
    let failing = true;
    await renderApp(<HomeScreen />, {
      setup: async ({ client }) => {
        const list = client.events.list.bind(client.events);
        client.events.list = async (ministryId) => {
          if (failing) throw new ApiError('server');
          return list(ministryId);
        };
      },
    });

    const retry = await screen.findByRole('button', { name: 'Tentar de novo' }, { timeout: 5000 });
    expect(screen.queryByText('Nenhum evento agendado')).toBeNull();
    failing = false;
    await fireEvent.press(retry);

    expect(await featured()).toBeTruthy();
  });

  it('offers the shortcuts with their names, the tuner and vocal training for anyone', async () => {
    await renderApp(<HomeScreen />, { userId: MOCK_IDS.users.bruno });

    const shortcuts = await screen.findByTestId('home-shortcuts');
    expect(within(shortcuts).getByRole('header', { name: 'Atalhos' })).toBeTruthy();
    const links = within(shortcuts).getAllByRole('link');
    expect(links.map((link) => link.props.accessibilityLabel)).toEqual([
      'Calendário litúrgico',
      'Buscar músicas',
      'Downloads',
      'Afinador',
      'Metrônomo',
      'Treino vocal',
    ]);
    for (const link of links) await fireEvent.press(link);
    expect(router.push.mock.calls.map(([path]) => path)).toEqual([
      '/calendar',
      '/songs',
      '/downloads',
      '/tuner',
      '/metronome',
      '/vocal',
    ]);
    expect(screen.queryByTestId('home-tools')).toBeNull();
  });

  it('opens the manual from the start screen', async () => {
    await renderApp(<HomeScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir o manual' }));

    expect(router.push).toHaveBeenCalledWith('/manual');
  });

  describe('while the agenda, which is above the shortcuts, still loads (DEM-122)', () => {
    const never = () => new Promise<never>(() => undefined);
    const shortcuts = () => screen.queryByTestId('home-shortcuts');

    it('shows no shortcut until the events arrive', async () => {
      await renderApp(<HomeScreen />, {
        setup: async ({ client }) => void (client.events.list = never),
      });
      await screen.findByRole('header', { name: 'Olá, Ana' });

      expect(shortcuts()).toBeNull();
    });

    it('waits too for the button of the musician mode', async () => {
      await renderApp(<HomeScreen />, {
        setup: async ({ client }) => void (client.setlists.get = never),
      });
      await featured();

      expect(shortcuts()).toBeNull();
    });

    it('shows the shortcuts when the events cannot be read', async () => {
      await renderApp(<HomeScreen />, {
        setup: async ({ client }) =>
          void (client.events.list = () => Promise.reject(new ApiError('server'))),
      });

      expect(await screen.findByTestId('home-shortcuts')).toBeTruthy();
    });
  });

  it('invites to warm up the voice in the hour before the mass, and not during it', async () => {
    const { unmount } = await renderApp(<HomeScreen />, {
      clock: () => new Date('2026-12-06T12:40:00.000Z'),
    });

    const suggestion = await screen.findByTestId('vocal-suggestion');
    await fireEvent.press(within(suggestion).getByRole('button', { name: 'Começar aquecimento' }));
    expect(router.push).toHaveBeenCalledWith(
      expect.stringMatching(/^\/vocal\/before-event\?event=/),
    );
    await unmount();

    await renderApp(<HomeScreen />, { clock: DURING_THE_MASS });
    await featured();
    expect(screen.queryByTestId('vocal-suggestion')).toBeNull();
  });

  it('identifies the group only by the ministry and tells the role', async () => {
    await renderApp(<HomeScreen />);

    await featured();
    expect(screen.queryByText(/Comunidade/)).toBeNull();
  });

  it('switches the active ministry', async () => {
    await renderApp(<HomeScreen />);
    await featured();

    await fireEvent.press(screen.getByLabelText(/^Ministério em uso:/));
    await fireEvent.press(screen.getByText('Coral Jovem Exemplo'));

    expect(await screen.findByRole('header', { name: 'Missa jovem' })).toBeTruthy();
    expect(screen.queryByText('Ensaio geral')).toBeNull();
  });
});
