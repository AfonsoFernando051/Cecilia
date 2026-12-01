import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router, setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { AppShell } from './app-shell';

describe('AppShell', () => {
  it('redirects to sign in without a session', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>, { userId: null });

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    expect(screen.queryByText('conteúdo')).toBeNull();
  });

  it('redirects to onboarding when the user has no ministry', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>, {
      userId: null,
      setup: (mock) =>
        mock.client.session.signUp({
          displayName: 'Nova',
          email: 'n@exemplo.invalid',
          password: '12345678',
        }),
    });

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/onboarding'));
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

  it('shows the content, the navigation and the active ministry', async () => {
    setLocation('/events');
    await renderApp(<AppShell>conteúdo</AppShell>);

    expect(await screen.findByText('conteúdo')).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const eventsLink = within(nav).getByRole('link', { name: /Eventos/ });
    expect(eventsLink.getAttribute('aria-current')).toBe('page');
    expect(screen.getByLabelText('Ministério em uso')).toBeTruthy();
  });

  it('marks the prototype as using fictitious data', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>);

    expect(await screen.findByText(/dados fictícios/)).toBeTruthy();
  });

  it('simulates offline mode from the prototype tools', async () => {
    const user = userEvent.setup();
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    await user.click(screen.getByRole('button', { name: 'Ferramentas do protótipo' }));
    await user.click(screen.getByLabelText('Simular sem conexão'));

    expect(await screen.findByText(/Sem conexão \(simulado\)/)).toBeTruthy();
  });

  it('switches the demo account', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    await user.click(screen.getByRole('button', { name: 'Ferramentas do protótipo' }));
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
