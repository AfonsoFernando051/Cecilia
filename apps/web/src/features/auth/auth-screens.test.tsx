import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { descriptionOf } from '../../test/field-description';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { RecoverScreen, ResetPasswordScreen, SignInScreen, SignUpScreen } from './auth-screens';

describe('SignInScreen', () => {
  it('keeps the colors of the Cecília icon, whatever palette was chosen in this browser', async () => {
    await renderApp(<SignInScreen />, { userId: null });

    expect(screen.getByRole('main').getAttribute('data-palette')).toBe('cecilia');
  });

  it('signs in with a demo account and goes to the dashboard', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SignInScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'qualquer');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.ana);
  });

  it('leads who does not know the app to its public presentation', async () => {
    await renderApp(<SignInScreen />, { userId: null });

    expect(screen.getByRole('link', { name: 'Conheça o Cecília' }).getAttribute('href')).toBe(
      '/about',
    );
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

  it('points at the missing fields without calling the server', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SignInScreen />, { userId: null });

    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    const email = screen.getByLabelText('E-mail');
    const password = screen.getByLabelText('Senha');
    await waitFor(() => expect(document.activeElement).toBe(email));
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(descriptionOf(email)).toBe('Informe o e-mail.');
    expect(descriptionOf(password)).toBe('Informe a senha.');
    expect(screen.queryByText('E-mail ou senha inválidos.')).toBeNull();
    expect(await mock.client.session.me()).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('points at the password alone when only it is missing', async () => {
    const user = userEvent.setup();
    await renderApp(<SignInScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'pessoa@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    const password = screen.getByLabelText('Senha');
    await waitFor(() => expect(document.activeElement).toBe(password));
    expect(descriptionOf(password)).toBe('Informe a senha.');
    expect(screen.getByLabelText('E-mail').getAttribute('aria-invalid')).toBeNull();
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
  it('creates a simulated account and goes home', async () => {
    const user = userEvent.setup();
    await renderApp(<SignUpScreen />, { userId: null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa Nova');
    await user.type(screen.getByLabelText('E-mail'), 'nova@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), '12345678');
    await user.type(screen.getByLabelText('Confirme a senha'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('follows the way to start chosen in the presentation, once (BR52)', async () => {
    localStorage.setItem('@app:onboarding:choice:v1', 'create');
    const user = userEvent.setup();
    await renderApp(<SignUpScreen />, { userId: null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa Nova');
    await user.type(screen.getByLabelText('E-mail'), 'nova@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), '12345678');
    await user.type(screen.getByLabelText('Confirme a senha'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ministries/join'));
    expect(localStorage.getItem('@app:onboarding:choice:v1')).toBeNull();
  });

  it('says which required fields are empty, without repeating the length rule', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    const name = screen.getByLabelText('Nome');
    await waitFor(() => expect(document.activeElement).toBe(name));
    expect(descriptionOf(name)).toBe('Informe seu nome.');
    expect(descriptionOf(screen.getByLabelText('E-mail'))).toBe('Informe o e-mail.');
    expect(descriptionOf(screen.getByLabelText('Senha'))).toBe(
      'Mínimo de 8 caracteres. Informe a senha.',
    );
    expect(descriptionOf(screen.getByLabelText('Confirme a senha'))).toBe('Repita a senha.');
    expect(screen.queryByText('Use pelo menos 8 caracteres.')).toBeNull();
    expect(await mock.client.session.me()).toBeNull();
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
  it('says what will be sent and for how long the link lasts', async () => {
    await renderApp(<RecoverScreen />, { userId: null });

    expect(
      screen.getByText(
        'Digite o e-mail da sua conta. Enviaremos um link para criar uma nova senha, válido por 30 minutos.',
      ),
    ).toBeTruthy();
  });

  it('confirms the simulated recovery request', async () => {
    const user = userEvent.setup();
    await renderApp(<RecoverScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/simulado/);
  });
});

describe('RecoverScreen before sending', () => {
  it('asks for the e-mail when it is empty', async () => {
    const user = userEvent.setup();
    await renderApp(<RecoverScreen />, { userId: null });

    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    const email = screen.getByLabelText('E-mail');
    await waitFor(() => expect(document.activeElement).toBe(email));
    expect(descriptionOf(email)).toBe('Informe o e-mail.');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('explains an address without the shape of an e-mail', async () => {
    const user = userEvent.setup();
    await renderApp(<RecoverScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'pessoa.exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(descriptionOf(screen.getByLabelText('E-mail'))).toBe(
      'Confira o e-mail: use o formato nome@exemplo.com.',
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says when no account has the address, and nothing about the inbox', async () => {
    const user = userEvent.setup();
    await renderApp(<RecoverScreen />, { userId: null });

    await user.type(screen.getByLabelText('E-mail'), 'ninguem@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    await waitFor(() =>
      expect(descriptionOf(screen.getByLabelText('E-mail'))).toBe(
        'Não encontramos uma conta com este e-mail.',
      ),
    );
    expect(screen.queryByRole('status')).toBeNull();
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

    await user.type(screen.getByLabelText('E-mail'), 'pessoa@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'qualquer-senha');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText(/Aguarde alguns minutos/)).toBeTruthy();
  });

  it('goes home after creating a real account', async () => {
    const user = userEvent.setup();
    renderRealApp(<SignUpScreen />, { me: async () => null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa Real');
    await user.type(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), 'senha-bem-longa');
    await user.type(screen.getByLabelText('Confirme a senha'), 'senha-bem-longa');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('says when the e-mail could not be sent, instead of sending the person to the inbox', async () => {
    const user = userEvent.setup();
    renderRealApp(<RecoverScreen />, {
      me: async () => null,
      requestPasswordReset: async () => {
        throw new ApiError('server', 'email_delivery_failed');
      },
    });

    await user.type(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByText(/Não conseguimos enviar o e-mail agora/)).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('does not claim that the recovery e-mail is simulated', async () => {
    const user = userEvent.setup();
    renderRealApp(<RecoverScreen />, { me: async () => null });

    await user.type(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await user.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect((await screen.findByRole('status')).textContent).toBe(
      'Enviamos o link. Confira sua caixa de entrada.',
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

it('provides public guidance before registration', async () => {
  await renderApp(<SignUpScreen />, { userId: null });
  expect(screen.getByRole('link', { name: 'Privacidade' }).getAttribute('href')).toBe('/privacy');
  expect(screen.getByRole('link', { name: 'Termos de uso' }).getAttribute('href')).toBe('/terms');
  expect(screen.queryByRole('link', { name: 'Direitos autorais' })).toBeNull();
});
