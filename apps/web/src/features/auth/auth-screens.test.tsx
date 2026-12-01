import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { RecoverScreen, SignInScreen, SignUpScreen } from './auth-screens';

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
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/onboarding'));
  });

  it('validates the password length before calling the API', async () => {
    const user = userEvent.setup();
    await renderApp(<SignUpScreen />, { userId: null });

    await user.type(screen.getByLabelText('Nome'), 'Pessoa');
    await user.type(screen.getByLabelText('E-mail'), 'p@exemplo.invalid');
    await user.type(screen.getByLabelText('Senha'), '123');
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
