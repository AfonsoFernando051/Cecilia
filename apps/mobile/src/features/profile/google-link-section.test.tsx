/** Vincular o Google à conta, no Perfil, no modo real (ADR-029). */
import { ApiError } from '@missa/api-client';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { google, nativeError } from '../../test/google-signin-mock';
import { renderApp } from '../../test/render-app';
import { googleClientIds, renderRealApp } from '../../test/render-real-app';
import { ProfileScreen } from './profile-screen';

const title = () => screen.queryByText('Entrar com Google');
const choose = () => screen.getByRole('button', { name: 'Continuar com Google' });

/** Como num aparelho lento: a conta demora a dizer como entra, e o título já está na tela. */
const slowSignInMethods = () =>
  jest.fn(
    () =>
      new Promise<{ password: boolean; google: boolean }>((resolve) =>
        setTimeout(() => resolve({ password: true, google: false }), 100),
      ),
  );

async function open(overrides: Parameters<typeof renderRealApp>[1] = {}) {
  const view = await renderRealApp(
    <ProfileScreen />,
    { signInMethods: slowSignInMethods(), ...overrides },
    { googleClientIds },
  );
  await screen.findByText('real@exemplo.invalid');
  return view;
}

/** O campo só aparece depois de a conta dizer como entra. */
const typePassword = async (value: string) =>
  fireEvent.changeText(await screen.findByLabelText('Sua senha'), value);

describe('Entrar com Google, no Perfil', () => {
  it('asks for the password and the Google account of an account that signs in with a password', async () => {
    await open();

    expect(await screen.findByLabelText('Sua senha')).toBeTruthy();
    expect(screen.getByText('Entrar com Google')).toBeTruthy();
    expect(choose()).toBeTruthy();
  });

  it('is not offered without the client IDs', async () => {
    await renderRealApp(<ProfileScreen />);
    await screen.findByText('real@exemplo.invalid');

    expect(title()).toBeNull();
  });

  it('is not offered in the demonstration', async () => {
    await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    expect(title()).toBeNull();
  });

  it('links the chosen Google account with the password', async () => {
    const { session } = await open();
    await screen.findByText('Entrar com Google');
    await typePassword('minha-senha');
    jest.mocked(session.signInMethods).mockResolvedValue({ password: true, google: true });

    await fireEvent.press(choose());

    await waitFor(() =>
      expect(session.linkGoogle).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'minha-senha',
      }),
    );
    expect(google.signOut).toHaveBeenCalled();
    expect(await screen.findByText(/Conta Google vinculada\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continuar com Google' })).toBeNull();
  });

  it('asks for the password before opening the Google account list', async () => {
    const { session } = await open();
    await screen.findByLabelText('Sua senha');

    await fireEvent.press(choose());

    expect(await screen.findByText('Digite sua senha para vincular o Google.')).toBeTruthy();
    expect(google.presentExplicitSignIn).not.toHaveBeenCalled();
    expect(session.linkGoogle).not.toHaveBeenCalled();
  });

  it('shows nothing when the person closes the account list', async () => {
    google.presentExplicitSignIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
    const { session } = await open();
    await screen.findByText('Entrar com Google');
    await typePassword('minha-senha');

    await fireEvent.press(choose());

    await waitFor(() => expect(google.presentExplicitSignIn).toHaveBeenCalled());
    expect(session.linkGoogle).not.toHaveBeenCalled();
    expect(screen.queryByText(/Senha incorreta|não foi possível|Não foi possível/i)).toBeNull();
  });

  it.each([
    [new ApiError('forbidden', 'invalid_password'), 'Senha incorreta.'],
    [
      new ApiError('conflict', 'google_already_linked'),
      /já está vinculada a outra conta de Cecília/,
    ],
    [new ApiError('network'), 'Verifique a internet e tente de novo.'],
  ])('explains the refusal %#', async (refusal, message) => {
    const { session } = await open();
    await screen.findByText('Entrar com Google');
    await typePassword('minha-senha');
    jest.mocked(session.linkGoogle).mockRejectedValueOnce(refusal);

    await fireEvent.press(choose());

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('explains a problem of the device before reaching the API', async () => {
    google.presentExplicitSignIn.mockRejectedValueOnce(nativeError('DEVELOPER_ERROR'));
    const { session } = await open();
    await screen.findByText('Entrar com Google');
    await typePassword('minha-senha');

    await fireEvent.press(choose());

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
    expect(session.linkGoogle).not.toHaveBeenCalled();
  });

  it('only says so when Google is already linked', async () => {
    await open({ signInMethods: async () => ({ password: true, google: true }) });

    expect(await screen.findByText(/Conta Google vinculada\./)).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continuar com Google' })).toBeNull();
  });

  it('says it could not check how the account signs in, instead of offering a link that may fail', async () => {
    await open({
      signInMethods: async () => {
        throw new ApiError('network');
      },
    });

    expect(await screen.findByText(/Não foi possível conferir como você entra/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continuar com Google' })).toBeNull();
  });
});

/** Conta criada pelo Google, sem senha: cria a senha no Perfil, e o Google confirma (ADR-038). */
describe('Criar senha na conta do Google, no Perfil', () => {
  const onlyGoogle = () =>
    open({ signInMethods: jest.fn(async () => ({ password: false, google: true })) });

  async function typeNew(password: string, again = password) {
    await fireEvent.changeText(await screen.findByLabelText('Nova senha'), password);
    await fireEvent.changeText(screen.getByLabelText('Repita a nova senha'), again);
  }

  it('offers a password to enter with the e-mail of the account, and the Google button to confirm', async () => {
    await onlyGoogle();

    expect(await screen.findByText(/Você entra só com o Google\./)).toBeTruthy();
    expect(
      screen.getByText(/Crie uma senha para entrar também com o e-mail real@exemplo\.invalid/),
    ).toBeTruthy();
    expect(screen.getByLabelText('Repita a nova senha')).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    expect(choose()).toBeTruthy();
  });

  it('creates the password with the Google account chosen after typing it', async () => {
    const { session } = await onlyGoogle();
    await typeNew('senha-nova-1');
    jest.mocked(session.signInMethods).mockResolvedValue({ password: true, google: true });

    await fireEvent.press(choose());

    await waitFor(() =>
      expect(session.createPassword).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'senha-nova-1',
      }),
    );
    expect(google.signOut).toHaveBeenCalled();
    expect(
      await screen.findByText(
        'Senha criada. Agora você também entra com real@exemplo.invalid e essa senha.',
      ),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
  });

  it.each([
    ['curta', 'curta', 'Use pelo menos 8 caracteres.'],
    ['senha-nova-1', 'senha-nova-2', 'As senhas não são iguais.'],
  ])(
    'checks the password before opening the Google account list (%s)',
    async (password, again, text) => {
      const { session } = await onlyGoogle();
      await typeNew(password, again);

      await fireEvent.press(choose());

      expect(await screen.findByText(text)).toBeTruthy();
      expect(google.presentExplicitSignIn).not.toHaveBeenCalled();
      expect(session.createPassword).not.toHaveBeenCalled();
    },
  );

  it('shows nothing when the person closes the account list', async () => {
    google.presentExplicitSignIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
    const { session } = await onlyGoogle();
    await typeNew('senha-nova-1');

    await fireEvent.press(choose());

    await waitFor(() => expect(google.presentExplicitSignIn).toHaveBeenCalled());
    expect(session.createPassword).not.toHaveBeenCalled();
    expect(screen.queryByText(/Não foi possível|não é a conta/)).toBeNull();
  });

  it('explains a Google account other than the one of the account', async () => {
    const { session } = await onlyGoogle();
    await typeNew('senha-nova-1');
    jest
      .mocked(session.createPassword)
      .mockRejectedValueOnce(new ApiError('forbidden', 'other_google_account'));

    await fireEvent.press(choose());

    expect(
      await screen.findByText(
        'Essa não é a conta Google com que você entra. Escolha a conta Google vinculada à sua conta.',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Nova senha')).toBeTruthy();
  });

  it('explains a problem of the device before reaching the API', async () => {
    google.presentExplicitSignIn.mockRejectedValueOnce(nativeError('DEVELOPER_ERROR'));
    const { session } = await onlyGoogle();
    await typeNew('senha-nova-1');

    await fireEvent.press(choose());

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
    expect(session.createPassword).not.toHaveBeenCalled();
  });
});
