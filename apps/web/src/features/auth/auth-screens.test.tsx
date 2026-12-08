import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { RecoverScreen, ResetPasswordScreen, SignInScreen, SignUpScreen } from './auth-screens';

describe('SignInScreen', () => {
  it('signs in with a demo account and goes to the dashboard', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SignInScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'qualquer');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.ana);
  });

  it('shows and hides the password on request', async () => {
    const user = userEvent.setup();
    await renderApp(<SignInScreen />, { userId: null });
    const field = screen.getByLabelText('Senha');
    expect(field.getAttribute('type')).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Mostrar: Senha' }));
    expect(field.getAttribute('type')).toBe('text');

    await user.click(screen.getByRole('button', { name: 'Ocultar: Senha' }));
    expect(field.getAttribute('type')).toBe('password');
  });

  it('shows an error for unknown accounts', async () => {
    const user = userEvent.setup();
    await renderApp(<SignInScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'ninguem@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'x');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('E-mail ou senha inválidos.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('offers one-click demo accounts and says the login is simulated', async () => {
    const user = userEvent.setup();
    await renderApp(<SignInScreen />, { userId: null });

    expect(screen.getByText(/Login simulado/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Bruno Lima/ }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });
});

describe('SignUpScreen', () => {
  it('creates a simulated account and goes to onboarding', async () => {
    const user = userEvent.setup();
    await renderApp(<SignUpScreen />, { userId: null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa Nova');
    await user.type(screen.getByLabelText('E-mail'), 'nova@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), '12345678');
    await user.type(screen.getByLabelText('Confirme a senha'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/onboarding'));
  });

  it('refuses a confirmation that differs from the password', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa');
    await user.type(screen.getByLabelText('E-mail'), 'p@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'senha-bem-longa');
    await user.type(screen.getByLabelText('Confirme a senha'), 'senha-bem-lonha');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(screen.getByText('As senhas não são iguais.')).toBeTruthy();
    expect(await mock.client.session.me()).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('validates the password length before calling the API', async () => {
    const user = userEvent.setup();
    await renderApp(<SignUpScreen />, { userId: null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa');
    await user.type(screen.getByLabelText('E-mail'), 'p@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), '123');
    await user.type(screen.getByLabelText('Confirme a senha'), '123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(screen.getByText('Use pelo menos 8 caracteres.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('RecoverScreen', () => {
  it('confirms the simulated recovery request', async () => {
    const user = userEvent.setup();
    await renderApp(<RecoverScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/simulado/);
  });
});

describe('access screens in real mode', () => {
  it('signs in without demonstration accounts or simulation notices', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<SignInScreen />, { me: async () => null });

    expect(screen.queryByText(/simulad/i)).toBeNull();
    expect(screen.queryByText('Contas de demonstração')).toBeNull();
    await user.type(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'senha-bem-longa');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(session.signIn).toHaveBeenCalledWith({
      email: 'real@exemplo.invalid',
      password: 'senha-bem-longa',
    });
  });

  it('asks to wait after too many attempts', async () => {
    const user = userEvent.setup();
    renderRealApp(<SignInScreen />, {
      me: async () => null,
      signIn: async () => {
        throw new ApiError('rate_limited');
      },
    });

    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText(/Aguarde alguns minutos/)).toBeTruthy();
  });

  it('goes home, not to onboarding, after creating a real account', async () => {
    const user = userEvent.setup();
    renderRealApp(<SignUpScreen />, { me: async () => null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa Real');
    await user.type(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'senha-bem-longa');
    await user.type(screen.getByLabelText('Confirme a senha'), 'senha-bem-longa');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('does not claim that the recovery e-mail is simulated', async () => {
    const user = userEvent.setup();
    renderRealApp(<RecoverScreen />, { me: async () => null });

    await user.type(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect((await screen.findByRole('status')).textContent).toBe(
      'Se houver uma conta com este e-mail, ela receberá as instruções.',
    );
    expect(screen.queryByText(/simulad/i)).toBeNull();
  });
});

describe('ResetPasswordScreen', () => {
  const openLink = (hash: string) =>
    window.history.replaceState(null, '', `/reset-password${hash}`);

  async function choose(password: string, confirmation = password) {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nova senha'), password);
    await user.type(screen.getByLabelText('Repita a nova senha'), confirmation);
    await user.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
  }

  it('sets the password with the token of the link and removes it from the address', async () => {
    openLink('#token=token-do-link');
    const { session } = renderRealApp(<ResetPasswordScreen />, { me: async () => null });

    await choose('senha-nova-longa');

    expect((await screen.findByRole('status')).textContent).toContain('Senha alterada');
    expect(session.resetPassword).toHaveBeenCalledWith('token-do-link', 'senha-nova-longa');
    expect(window.location.hash).toBe('');
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/sign-in');
  });

  it('checks the length and the repetition before calling the API', async () => {
    openLink('#token=token-do-link');
    const { session } = renderRealApp(<ResetPasswordScreen />, { me: async () => null });

    await choose('curta');
    expect(await screen.findByText('Use pelo menos 8 caracteres.')).toBeTruthy();

    await userEvent.clear(screen.getByLabelText('Nova senha'));
    await userEvent.clear(screen.getByLabelText('Repita a nova senha'));
    await choose('senha-nova-longa', 'senha-nova-lonha');

    expect(await screen.findByText('As senhas não são iguais.')).toBeTruthy();
    expect(session.resetPassword).not.toHaveBeenCalled();
  });

  it('shows each of the two passwords on its own', async () => {
    openLink('#token=token-do-link');
    renderRealApp(<ResetPasswordScreen />, { me: async () => null });
    const repeated = await screen.findByLabelText('Repita a nova senha');

    await userEvent.click(screen.getByRole('button', { name: 'Mostrar: Repita a nova senha' }));

    expect(repeated.getAttribute('type')).toBe('text');
    expect(screen.getByLabelText('Nova senha').getAttribute('type')).toBe('password');
  });

  it('explains a link that no longer works', async () => {
    openLink('#token=velho');
    renderRealApp(<ResetPasswordScreen />, {
      me: async () => null,
      resetPassword: async () => {
        throw new ApiError('validation', 'invalid_reset_token');
      },
    });

    await choose('senha-nova-longa');

    expect(await screen.findByText(/Este link não é mais válido/)).toBeTruthy();
  });

  it('asks for a new link when the address has no token', async () => {
    openLink('');
    renderRealApp(<ResetPasswordScreen />, { me: async () => null });

    expect(await screen.findByText(/Este link está incompleto/)).toBeTruthy();
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
    expect(screen.getByRole('link', { name: 'Pedir um novo link' }).getAttribute('href')).toBe(
      '/recover',
    );
  });
});
