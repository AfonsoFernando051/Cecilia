import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { RequireSession } from '../session/require-session';
import { openDocument } from './open-document';
import { ProfileScreen } from './profile-screen';

// O jsdom não carrega documentos: só se confere o endereço pedido.
vi.mock('./open-document', () => ({ openDocument: vi.fn() }));

describe('ProfileScreen', () => {
  it('shows the account and links to the other sections', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByText('ana@exemplo.invalid')).toBeTruthy();
    for (const name of ['Calendário', 'Downloads', 'Planos']) {
      expect(screen.getByRole('link', { name })).toBeTruthy();
    }
  });

  it('links to the tuner among the other sections', async () => {
    await renderApp(<ProfileScreen />);

    const sections = await screen.findByRole('navigation', { name: 'Mais seções' });

    expect(within(sections).getByRole('link', { name: 'Afinador' }).getAttribute('href')).toBe(
      '/tuner',
    );
  });

  it('changes the reading preference for chords', async () => {
    const user = userEvent.setup();
    await renderApp(<ProfileScreen />);
    const checkbox = await screen.findByRole('checkbox', {
      name: 'Mostrar acordes no modo músico',
    });

    await user.click(checkbox);

    expect(checkbox).toHaveProperty('checked', false);
  });

  it('offers the theme choice', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByLabelText('Tema do aplicativo')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Cores' })).toBeTruthy();
  });

  it('links moderators to the moderation area', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.carla });

    const link = await screen.findByRole('link', { name: 'Moderação' });
    expect(link.getAttribute('href')).toBe('/moderation');
  });

  it('signs out', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ProfileScreen />);

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    await expect(mock.client.session.me()).resolves.toBeNull();
  });

  describe('deleting the account (DEM-020)', () => {
    const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(await screen.findByRole('button', { name: 'Excluir minha conta' }));
      return screen.findByRole('dialog', { name: 'Excluir minha conta' });
    };

    it('says what happens before asking, including how to undo', async () => {
      const user = userEvent.setup();
      await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.bruno });

      const dialog = await openDialog(user);

      expect(dialog.textContent).toMatch(/sai dos ministérios agora/);
      expect(dialog.textContent).toMatch(/apagados depois de 15 dias/);
      expect(dialog.textContent).toMatch(/entrar de novo antes disso, o pedido é cancelado/);
    });

    it('asks with the password and goes to the confirmation page, signed out', async () => {
      const user = userEvent.setup();
      const { mock } = await renderApp(
        <RequireSession>
          <ProfileScreen />
        </RequireSession>,
        { userId: MOCK_IDS.users.bruno },
      );
      await openDialog(user);

      await user.type(screen.getByLabelText('Sua senha'), 'qualquer');
      await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));

      await waitFor(() => expect(openDocument).toHaveBeenCalledWith('/delete-account?requested=1'));
      // A guarda de rotas não pode atravessar a confirmação com a tela de entrada.
      expect(router.replace).not.toHaveBeenCalled();
      await expect(mock.client.session.me()).resolves.toBeNull();
    });

    it('shows the password typed to confirm, on request', async () => {
      const user = userEvent.setup();
      await renderApp(<ProfileScreen />);
      await openDialog(user);

      await user.click(screen.getByRole('button', { name: 'Mostrar: Sua senha' }));

      expect(screen.getByLabelText('Sua senha').getAttribute('type')).toBe('text');
    });

    it('starts clean when opened again after a refusal', async () => {
      const user = userEvent.setup();
      await renderApp(<ProfileScreen />);
      await openDialog(user);
      await user.type(screen.getByLabelText('Sua senha'), 'qualquer');
      await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
      await screen.findByRole('alert');

      await user.click(screen.getByRole('button', { name: 'Voltar' }));
      await openDialog(user);

      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByLabelText('Sua senha')).toHaveProperty('value', '');
    });

    it('explains a refusal and keeps the person where they are', async () => {
      const user = userEvent.setup();
      const { mock } = await renderApp(<ProfileScreen />);
      await openDialog(user);

      await user.type(screen.getByLabelText('Sua senha'), 'qualquer');
      await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));

      expect((await screen.findByRole('alert')).textContent).toMatch(/Passe a administração/);
      expect(openDocument).not.toHaveBeenCalled();
      await expect(mock.client.session.me()).resolves.not.toBeNull();
    });
  });
});
