import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { RequireSession } from '../session/require-session';
import { openDocument } from './open-document';
import { ProfileScreen } from './profile-screen';

// O jsdom não carrega documentos: só se confere o endereço pedido.
vi.mock('./open-document', () => ({ openDocument: vi.fn() }));

const { users, ministries } = MOCK_IDS;
const links = (area: HTMLElement) =>
  within(area)
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('ProfileScreen', () => {
  it('opens with the person, their e-mail and their roles on the platform', async () => {
    await renderApp(<ProfileScreen />, { userId: users.carla });

    expect(await screen.findByRole('heading', { level: 1, name: 'Carla Souza' })).toBeTruthy();
    expect(screen.getByText('carla@exemplo.invalid')).toBeTruthy();
    const roles = screen.getByRole('list', { name: 'Papéis na Cecília' });
    expect(
      within(roles)
        .getAllByRole('listitem')
        .map((role) => role.textContent),
    ).toEqual(['Moderação', 'Administração']);
  });

  it('shows no role to a person without one', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Ana Ribeiro' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Papéis na Cecília' })).toBeNull();
  });

  it('leads to each ministry, with the role there and which one is in use', async () => {
    await renderApp(<ProfileScreen />);

    const list = await screen.findByRole('list', { name: 'Meus ministérios' });
    const parish = within(list).getByRole('link', { name: /Ministério de Música Exemplo/ });
    const youth = within(list).getByRole('link', { name: /Coral Jovem Exemplo/ });

    expect(parish.getAttribute('href')).toBe(`/ministries/${ministries.parish}`);
    expect(parish.textContent).toMatch(/Coordenação · 3 membros.*Em uso/);
    expect(youth.getAttribute('href')).toBe(`/ministries/${ministries.youth}`);
    expect(youth.textContent).not.toContain('Em uso');
    expect(
      within(list).getByRole('link', { name: 'Criar ou entrar em outro' }).getAttribute('href'),
    ).toBe('/ministries/join');
  });

  it('does not say the person has no ministry while the list is loading', async () => {
    await renderApp(<ProfileScreen />, {
      setup: async (mock) => {
        mock.client.ministries.listMine = () => new Promise(() => {});
      },
    });

    await screen.findByRole('heading', { level: 1, name: 'Ana Ribeiro' });
    expect(await screen.findByRole('status', { name: 'Carregando' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Criar ou entrar/ })).toBeNull();
  });

  it('brings the sections that the bottom bar leaves out', async () => {
    await renderApp(<ProfileScreen />);

    const sections = await screen.findByRole('navigation', { name: 'Mais seções' });

    expect(links(sections)).toEqual([
      'Calendário',
      'Downloads',
      'Afinador',
      'Metrônomo',
      'Treino vocal',
      'Manual',
      'Baixar o app',
      'Apoiar o Cecília',
    ]);
    expect(within(sections).getByRole('link', { name: 'Afinador' }).getAttribute('href')).toBe(
      '/tuner',
    );
  });

  it('adds the moderation area for moderators', async () => {
    await renderApp(<ProfileScreen />, { userId: users.carla });

    const sections = await screen.findByRole('navigation', { name: 'Mais seções' });

    expect(within(sections).getByRole('link', { name: 'Moderação' }).getAttribute('href')).toBe(
      '/moderation',
    );
    // Administração fica aqui, e não na barra inferior, que já tem seis abas.
    expect(within(sections).getByRole('link', { name: 'Usuários' }).getAttribute('href')).toBe(
      '/admin',
    );
    expect(within(sections).getByRole('link', { name: 'Uso' }).getAttribute('href')).toBe('/usage');
  });

  it('leads to the notifications and to the appearance, each on a screen of its own', async () => {
    await renderApp(<ProfileScreen />);

    const settings = await screen.findByRole('list', { name: 'Avisos e aparência' });

    expect(
      within(settings)
        .getByRole('link', { name: /Notificações/ })
        .getAttribute('href'),
    ).toBe('/profile/notifications');
    expect(
      within(settings)
        .getByRole('link', { name: /Aparência/ })
        .getAttribute('href'),
    ).toBe('/profile/appearance');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Cores' })).toBeNull();
  });

  it('signs out', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ProfileScreen />);

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    await expect(mock.client.session.me()).resolves.toBeNull();
  });

  it('says when it could not sign out, and stays', async () => {
    const user = userEvent.setup();
    renderRealApp(<ProfileScreen />, {
      signOut: async () => {
        throw new ApiError('network');
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível sair/);
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('deleting the account (DEM-020)', () => {
  const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    return screen.findByRole('dialog', { name: 'Excluir minha conta' });
  };
  const confirm = (dialog: HTMLElement) =>
    within(dialog).getByRole('button', { name: 'Excluir minha conta' });

  it('says what happens now, later and what stays, and how to undo', async () => {
    const user = userEvent.setup();
    await renderApp(<ProfileScreen />, { userId: users.bruno });

    const dialog = await openDialog(user);

    expect(dialog.textContent).toMatch(/Agora: sua conta sai dos ministérios\./);
    expect(dialog.textContent).toMatch(/Em 15 dias: seus dados pessoais .* são apagados\./);
    expect(dialog.textContent).toMatch(/O que fica: repertórios e eventos .* sem o seu nome\./);
    expect(dialog.textContent).toMatch(/Entre de novo em até 15 dias e o pedido é cancelado\./);
  });

  it('asks with the password and goes to the confirmation page, signed out', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(
      <RequireSession>
        <ProfileScreen />
      </RequireSession>,
      { userId: users.bruno },
    );
    const dialog = await openDialog(user);

    await user.type(await within(dialog).findByLabelText('Sua senha'), 'qualquer');
    await user.click(confirm(dialog));

    await waitFor(() => expect(openDocument).toHaveBeenCalledWith('/delete-account?requested=1'));
    // A guarda de rotas não pode atravessar a confirmação com a tela de entrada.
    expect(router.replace).not.toHaveBeenCalled();
    await expect(mock.client.session.me()).resolves.toBeNull();
  });

  it('shows the password typed to confirm, on request', async () => {
    const user = userEvent.setup();
    await renderApp(<ProfileScreen />);
    await openDialog(user);

    await user.click(await screen.findByRole('button', { name: 'Mostrar: Sua senha' }));

    expect(screen.getByLabelText('Sua senha').getAttribute('type')).toBe('text');
  });

  it('starts clean when opened again after a refusal', async () => {
    const user = userEvent.setup();
    await renderApp(<ProfileScreen />);
    const dialog = await openDialog(user);
    await user.type(await screen.findByLabelText('Sua senha'), 'qualquer');
    await user.click(confirm(dialog));
    await screen.findByRole('alert');

    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    await openDialog(user);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Sua senha')).toHaveProperty('value', '');
  });

  it('explains a refusal and keeps the person where they are', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ProfileScreen />);
    const dialog = await openDialog(user);

    await user.type(await screen.findByLabelText('Sua senha'), 'qualquer');
    await user.click(confirm(dialog));

    expect((await screen.findByRole('alert')).textContent).toMatch(/Passe a administração/);
    expect(openDocument).not.toHaveBeenCalled();
    await expect(mock.client.session.me()).resolves.not.toBeNull();
  });

  it('does not ask an account that only uses Google for a password it does not have', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<ProfileScreen />, {
      signInMethods: async () => ({ password: false, google: true }),
    });
    await screen.findByText('Ainda sem senha.');

    const dialog = await openDialog(user);

    expect(within(dialog).queryByLabelText('Sua senha')).toBeNull();
    // Sem nada a digitar, um Enter a mais não pode excluir a conta: o foco começa em desistir.
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Voltar' }));
    await user.click(confirm(dialog));
    await waitFor(() => expect(session.requestAccountDeletion).toHaveBeenCalledWith(undefined));
    expect(openDocument).toHaveBeenCalledWith('/delete-account?requested=1');
  });

  it('lets the server decide when it could not tell how the account signs in', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<ProfileScreen />, {
      signInMethods: async () => {
        throw new ApiError('network');
      },
    });
    await screen.findByText(/Não foi possível conferir como você entra/);

    const dialog = await openDialog(user);

    expect(within(dialog).getByLabelText('Sua senha')).toHaveProperty('required', false);
    expect(dialog.textContent).toContain('Se você entra só com o Google, deixe em branco.');
    await user.click(confirm(dialog));
    await waitFor(() => expect(session.requestAccountDeletion).toHaveBeenCalledWith(undefined));
  });
});
