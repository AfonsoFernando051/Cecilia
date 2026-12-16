import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { watchFieldFocus } from '../../test/field-focus';
import { SignInScreen } from './sign-in-screen';

describe('SignInScreen', () => {
  it('signs in with a demo account and says the login is simulated', async () => {
    const { mock } = await renderApp(<SignInScreen />, { userId: null });
    expect(screen.getByText(/Login simulado/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Entrar como Ana Ribeiro'));

    await waitFor(async () =>
      expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.ana),
    );
  });

  it('signs in with e-mail and password', async () => {
    const { mock } = await renderApp(<SignInScreen />, { userId: null });

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'bruno@exemplo.invalid');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'qualquer');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(async () =>
      expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.bruno),
    );
  });

  it('shows and hides the password on request, without the keyboard correcting it', async () => {
    await renderApp(<SignInScreen />, { userId: null });
    const field = () => screen.getByLabelText('Senha').props;
    expect(field().secureTextEntry).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar: Senha' }));
    expect(field()).toMatchObject({
      secureTextEntry: false,
      autoCapitalize: 'none',
      autoCorrect: false,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar: Senha' }));
    expect(field().secureTextEntry).toBe(true);
  });

  it('points at the missing fields without calling the server', async () => {
    const focused = watchFieldFocus();
    const { mock } = await renderApp(<SignInScreen />, { userId: null });

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(focused()).toBe('E-mail'));
    expect(screen.getByText('Informe o e-mail.')).toBeTruthy();
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(screen.getByLabelText('E-mail').props.accessibilityHint).toBe('Informe o e-mail.');
    expect(screen.queryByText('E-mail ou senha inválidos.')).toBeNull();
    expect(await mock.client.session.me()).toBeNull();
  });

  it('points at the password alone when only it is missing', async () => {
    const focused = watchFieldFocus();
    await renderApp(<SignInScreen />, { userId: null });

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'pessoa@exemplo.invalid');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(focused()).toBe('Senha'));
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(screen.queryByText('Informe o e-mail.')).toBeNull();
  });

  it('explains wrong credentials', async () => {
    await renderApp(<SignInScreen />, { userId: null });

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'x@exemplo.invalid');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'qualquer-senha');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('E-mail ou senha inválidos.')).toBeTruthy();
  });

  it('opens the sign-up screen', async () => {
    await renderApp(<SignInScreen />, { userId: null });

    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

    expect(router.push).toHaveBeenCalledWith('/sign-up');
  });

  it('opens the password recovery', async () => {
    await renderApp(<SignInScreen />, { userId: null });

    await fireEvent.press(screen.getByRole('button', { name: 'Esqueci a senha' }));

    expect(router.push).toHaveBeenCalledWith('/recover');
  });
});

describe('SignInScreen in real mode', () => {
  it('signs in without demonstration accounts or simulation notices', async () => {
    const { session } = await renderRealApp(<SignInScreen />, { me: async () => null });
    expect(screen.queryByText(/simulad/i)).toBeNull();
    expect(screen.queryByText('Contas de demonstração')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-bem-longa');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() =>
      expect(session.signIn).toHaveBeenCalledWith({
        email: 'real@exemplo.invalid',
        password: 'senha-bem-longa',
      }),
    );
  });
});
