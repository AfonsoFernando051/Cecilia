import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { createInMemoryOfflineStore } from '@missa/sync';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router, setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { fakeApi } from '../../test/fake-api';
import { account, renderRealApp } from '../../test/render-real-app';
import { LibraryScreen } from '../catalog/library-screen';
import { hasSeenOnboarding } from '../../providers/onboarding-storage';
import { AppShell } from './app-shell';

describe('AppShell', () => {
  it('redirects to sign in without a session', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>, { userId: null });

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    expect(screen.queryByText('conteúdo')).toBeNull();
    expect(hasSeenOnboarding()).toBe(false);
  });

  it('opens the app right after sign up, with no first steps to fill in', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>, {
      userId: null,
      setup: (mock) =>
        mock.client.session.signUp({
          displayName: 'Nova',
          email: 'n@exemplo.invalid',
          password: '12345678',
        }),
    });

    expect(await screen.findByText('conteúdo')).toBeTruthy();
    expect(hasSeenOnboarding()).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('offers a retry instead of redirecting when the server is unreachable', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<AppShell>conteúdo</AppShell>, {
      setup: async (m) => m.controls.set({ offline: true }),
    });

    expect(await screen.findByText('Sem conexão')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();

    mock.controls.set({ offline: false });
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('conteúdo')).toBeTruthy();
  });

  it('leaves the events to the home, which shows them in full', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>);
    const sidebar = await screen.findByRole('complementary', { name: 'Barra lateral' });
    await within(sidebar).findByRole('option', { name: 'Ministério de Música Exemplo' });

    expect(within(sidebar).queryByRole('link', { name: /Ensaio geral/ })).toBeNull();
  });

  it('shows the event happening now in the sidebar', async () => {
    setLocation('/events');
    await renderApp(<AppShell>conteúdo</AppShell>, {
      clock: () => new Date('2026-12-06T13:30:00.000Z'),
    });

    const sidebar = await screen.findByRole('complementary', { name: 'Barra lateral' });
    const now = await within(sidebar).findByRole('list', { name: 'Em andamento' });
    expect(within(now).getByRole('link', { name: /Missa das 10h.*6 de dezembro/ })).toBeTruthy();
  });

  it('shows the content and the sidebar with the active ministry and next events', async () => {
    setLocation('/events');
    await renderApp(<AppShell>conteúdo</AppShell>);

    expect(await screen.findByText('conteúdo')).toBeTruthy();
    const sidebar = screen.getByRole('complementary', { name: 'Barra lateral' });
    const nav = within(sidebar).getByRole('navigation', { name: 'Principal' });
    const eventsLink = within(nav).getByRole('link', { name: 'Eventos' });
    expect(eventsLink.getAttribute('aria-current')).toBe('page');
    expect(within(sidebar).getByLabelText('Ministério em uso')).toBeTruthy();
    expect(await within(sidebar).findByRole('link', { name: /Ensaio geral/ })).toBeTruthy();
  });

  it('groups the sidebar: the ministry, what to play, the account and the administration', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>, { userId: MOCK_IDS.users.carla });
    await screen.findByText('conteúdo');

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const group = (name: string) =>
      within(within(nav).getByRole('list', { name }))
        .getAllByRole('link')
        .map((link) => link.textContent);

    expect(group('Ministério')).toEqual(['Início', 'Eventos', 'Calendário', 'Ministério']);
    expect(group('Para tocar')).toEqual([
      'Biblioteca',
      'Playlists',
      'Downloads',
      'Afinador',
      'Metrônomo',
      'Treino vocal',
    ]);
    expect(group('Conta')).toEqual(['Perfil', 'Manual', 'Baixar o app', 'Apoiar o Cecília']);
    expect(group('Administração')).toEqual(['Moderação', 'Importar músicas', 'Usuários', 'Uso']);
  });

  it('offers the tuner in the main navigation', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    const nav = screen.getByRole('navigation', { name: 'Principal' });

    expect(within(nav).getByRole('link', { name: 'Afinador' }).getAttribute('href')).toBe('/tuner');
  });

  it('adds the moderation section only for moderators', async () => {
    const { unmount } = await renderApp(<AppShell>conteúdo</AppShell>, {
      userId: MOCK_IDS.users.carla,
    });
    const link = await screen.findByRole('link', { name: 'Moderação' });
    expect(link.getAttribute('href')).toBe('/moderation');
    unmount();

    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');
    expect(screen.queryByRole('link', { name: 'Moderação' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Importar músicas' })).toBeNull();
  });

  it('offers the song import to moderators and to administrators, and to no one else', async () => {
    const { users } = MOCK_IDS;
    const administrator = await renderApp(<AppShell>conteúdo</AppShell>, {
      userId: users.carla,
      setup: async (mock) => {
        await mock.client.admin.setRole(users.ana, 'admin', true);
        await mock.client.admin.setRole(users.ana, 'moderator', false);
        await mock.controls.signInAs(users.ana);
      },
    });
    const link = await screen.findByRole('link', { name: 'Importar músicas' });
    expect(link.getAttribute('href')).toBe('/import-songs');
    expect(screen.queryByRole('link', { name: 'Moderação' })).toBeNull();
    administrator.unmount();

    await renderApp(<AppShell>conteúdo</AppShell>, {
      userId: users.carla,
      setup: async (mock) => {
        await mock.client.admin.setRole(users.ana, 'moderator', true);
        await mock.controls.signInAs(users.ana);
      },
    });
    expect(await screen.findByRole('link', { name: 'Importar músicas' })).toBeTruthy();
  });

  it('offers a bottom bar with the main sections on small screens', async () => {
    setLocation('/songs');
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    const bar = screen.getByRole('navigation', { name: 'Seções' });
    expect(
      within(bar)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Início', 'Eventos', 'Biblioteca', 'Playlists', 'Ministério', 'Perfil']);
    expect(within(bar).getByRole('link', { name: 'Biblioteca' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('replaces the bottom bar with a way back on detail screens', async () => {
    setLocation('/events/abc');
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    expect(screen.queryByRole('navigation', { name: 'Seções' })).toBeNull();
    // Um no topo do celular e outro acima do conteúdo no computador.
    const ways = screen.getAllByRole('link', { name: 'Voltar para Eventos' });
    expect(ways).toHaveLength(2);
    expect(ways.every((link) => link.getAttribute('href') === '/events')).toBe(true);
  });

  it('offers the way back on wide screens too, as in a playlist or a profile screen', async () => {
    setLocation('/profile/appearance');
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    const desktop = screen.getByTestId('desktop-parent');
    expect(
      within(desktop).getByRole('link', { name: 'Voltar para Perfil' }).getAttribute('href'),
    ).toBe('/profile');
  });

  it('marks the demonstration as using fictitious data', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>);

    expect(await screen.findByText(/dados fictícios/)).toBeTruthy();
  });

  it('simulates offline mode from the prototype tools', async () => {
    const user = userEvent.setup();
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    await user.click(screen.getByRole('button', { name: 'Ferramentas da demonstração' }));
    await user.click(screen.getByLabelText('Simular sem conexão'));

    expect(await screen.findByText(/Sem conexão \(simulado\)/)).toBeTruthy();
  });

  it('switches the demo account', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    await user.click(screen.getByRole('button', { name: 'Ferramentas da demonstração' }));
    await user.selectOptions(screen.getByLabelText('Conta em uso'), MOCK_IDS.users.bruno);

    await waitFor(async () =>
      expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.bruno),
    );
  });

  it('signs out and clears local downloads', async () => {
    const user = userEvent.setup();
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    await user.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
  });
});

describe('AppShell in real mode', () => {
  const links = (navigation: HTMLElement) =>
    within(navigation)
      .getAllByRole('link')
      .map((link) => link.textContent);

  it('opens the app with the connected areas only, without demonstration notices', async () => {
    setLocation('/events');
    renderRealApp(<AppShell>conteúdo</AppShell>, {
      me: async () => ({ ...account, isModerator: true }),
    });

    expect(await screen.findByText('conteúdo')).toBeTruthy();
    const bottomBar = ['Início', 'Eventos', 'Biblioteca', 'Playlists', 'Ministério', 'Perfil'];
    const [home, events, library, playlists, ministry, profile] = bottomBar;
    const connected = [
      home,
      events,
      'Calendário',
      ministry,
      library,
      playlists,
      'Downloads',
      'Afinador',
      'Metrônomo',
      'Treino vocal',
      profile,
      'Manual',
      'Baixar o app',
      'Apoiar o Cecília',
    ];
    // A moderação só entra na barra lateral, e só para quem é moderador.
    expect(links(screen.getByRole('navigation', { name: 'Principal' }))).toEqual([
      ...connected,
      'Moderação',
      'Importar músicas',
    ]);
    expect(links(screen.getByRole('navigation', { name: 'Seções' }))).toEqual(bottomBar);
    const sidebar = screen.getByRole('complementary', { name: 'Barra lateral' });
    expect(within(sidebar).getByRole('option', { name: 'Coro real' })).toBeTruthy();
    expect(await within(sidebar).findByRole('link', { name: /Missa da API/ })).toBeTruthy();
    expect(screen.queryByText(/Protótipo|Modo demonstração|dados fictícios/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ferramentas da demonstração' })).toBeNull();
  });

  it('adds the users section to the sidebar of administrators, leaving the bottom bar short', async () => {
    renderRealApp(<AppShell>conteúdo</AppShell>, {
      me: async () => ({ ...account, isAdmin: true }),
    });

    await screen.findByText('conteúdo');
    const sidebar = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(sidebar).getByRole('link', { name: 'Usuários' }).getAttribute('href')).toBe(
      '/admin',
    );
    expect(within(sidebar).getByRole('link', { name: 'Uso' }).getAttribute('href')).toBe('/usage');
    const bar = screen.getByRole('navigation', { name: 'Seções' });
    expect(within(bar).queryByRole('link', { name: 'Usuários' })).toBeNull();
  });

  it('does not offer the users tab to who is not an administrator', async () => {
    renderRealApp(<AppShell>conteúdo</AppShell>);

    await screen.findByText('conteúdo');
    expect(screen.queryByRole('link', { name: 'Usuários' })).toBeNull();
  });

  it('does not offer moderation to who is not a moderator', async () => {
    renderRealApp(<AppShell>conteúdo</AppShell>);

    await screen.findByText('conteúdo');
    expect(screen.queryByRole('link', { name: 'Moderação' })).toBeNull();
  });

  describe('with the server unreachable', () => {
    const unreachable = async () => {
      throw new ApiError('network');
    };

    it('points to the copies kept on the device', async () => {
      renderRealApp(
        <AppShell>conteúdo</AppShell>,
        { send: unreachable },
        { openOfflineStore: () => createInMemoryOfflineStore() },
      );

      expect(await screen.findByText('Sem conexão')).toBeTruthy();
      expect(
        screen.getByRole('link', { name: 'Abrir as cópias deste aparelho' }).getAttribute('href'),
      ).toBe('/offline');
      expect(router.replace).not.toHaveBeenCalled();
    });

    it('does not offer device copies for an error that is not the connection', async () => {
      renderRealApp(
        <AppShell>conteúdo</AppShell>,
        {
          send: async () => {
            throw new ApiError('server');
          },
        },
        { openOfflineStore: () => createInMemoryOfflineStore() },
      );

      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.queryByRole('link', { name: /cópias deste aparelho/ })).toBeNull();
    });
  });

  it('redirects to sign in without a session', async () => {
    renderRealApp(<AppShell>conteúdo</AppShell>, {
      me: async () => null,
      send: fakeApi({ 'GET /ministries': { status: 401, body: undefined } }),
    });

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
  });
});

describe('leaving from the sidebar', () => {
  it('explains a sign out that failed and stays', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<AppShell>conteúdo</AppShell>);
    mock.client.session.signOut = async () => {
      throw new ApiError('network');
    };
    const sidebar = await screen.findByRole('complementary', { name: 'Barra lateral' });

    await user.click(within(sidebar).getByRole('button', { name: 'Sair' }));

    expect((await within(sidebar).findByRole('alert')).textContent).toContain(
      'Não foi possível sair.',
    );
    expect(router.replace).not.toHaveBeenCalledWith('/sign-in');
  });

  it('goes back to the search and page of the library the song was opened from', async () => {
    setLocation(
      '/songs/song-morning-light',
      `back=${encodeURIComponent('/songs?q=a+barca&page=2')}`,
    );
    await renderApp(<AppShell>conteúdo</AppShell>);

    const back = await screen.findByRole('link', { name: 'Voltar para Biblioteca' });
    expect(back.getAttribute('href')).toBe('/songs?q=a+barca&page=2');
  });

  it('goes back to the whole library from a song opened directly, after a search', async () => {
    window.history.replaceState(null, '', '/songs?q=senhor&page=2');
    setLocation('/songs', 'q=senhor&page=2');
    await renderApp(
      <AppShell>
        <LibraryScreen />
      </AppShell>,
    );
    await screen.findByRole('list', { name: 'Músicas' });
    cleanup();

    setLocation('/songs/song-morning-light');
    await renderApp(<AppShell>conteúdo</AppShell>);

    const back = await screen.findByRole('link', { name: 'Voltar para Biblioteca' });
    expect(back.getAttribute('href')).toBe('/songs');
  });
});
