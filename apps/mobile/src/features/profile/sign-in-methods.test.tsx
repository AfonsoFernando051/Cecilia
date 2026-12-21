/** Como a conta entra, no Perfil, no modo real: conectar o Google (ADR-029) e criar a senha (ADR-038). */
import { ApiError } from '@missa/api-client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { google, nativeError } from '../../test/google-signin-mock';
import { renderApp } from '../../test/render-app';
import { googleClientIds, renderRealApp } from '../../test/render-real-app';
import { ProfileScreen } from './profile-screen';

const googleRow = () => screen.queryByText('Google');
const choose = () => screen.getByRole('button', { name: 'Continuar com Google' });
/** O formulário só abre numa folha, quando a pessoa pede. */
const connect = async () =>
  fireEvent.press(await screen.findByRole('button', { name: 'Conectar' }));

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

describe('Conectar o Google, no Perfil', () => {
  it('says it is still checking, on a slow network', async () => {
    let finish!: () => void;
    const response = new Promise<{ password: boolean; google: boolean }>((resolve) => {
      finish = () => resolve({ password: true, google: false });
    });
    await open({ signInMethods: jest.fn(() => response) });

    expect(screen.getByText('Conferindo como você entra')).toBeTruthy();
    expect(googleRow()).toBeNull();
    await act(async () => {
      finish();
      await response;
    });
    expect(await screen.findByText('Google')).toBeTruthy();
    expect(screen.queryByText('Conferindo como você entra')).toBeNull();
  });

  it('shows one line per way in, with no form open', async () => {
    await open();

    expect(await screen.findByText('Entre também com ele.')).toBeTruthy();
    expect(screen.getByText('E-mail e senha')).toBeTruthy();
    expect(screen.getByText('Você entra assim.')).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
  });

  it('asks for the password and the Google account in a sheet', async () => {
    await open();

    await connect();

    expect(screen.getByText('Conectar o Google')).toBeTruthy();
    expect(screen.getByLabelText('Sua senha')).toBeTruthy();
    expect(choose()).toBeTruthy();
  });

  it('forgets the password typed when the sheet is closed', async () => {
    await open();
    await connect();
    await typePassword('minha-senha');

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    await connect();

    expect(screen.getByLabelText('Sua senha').props.value).toBe('');
  });

  it('is not offered without the client IDs', async () => {
    await renderRealApp(<ProfileScreen />);

    expect(await screen.findByText('E-mail e senha')).toBeTruthy();
    expect(googleRow()).toBeNull();
  });

  it('is not offered in the demonstration', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByText('E-mail e senha')).toBeTruthy();
    expect(googleRow()).toBeNull();
  });

  it('connects the chosen Google account with the password, and says so', async () => {
    const { session } = await open();
    await connect();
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
    expect(
      await screen.findByText('Conta Google conectada. Agora você também entra com ela.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    expect(await screen.findByText('Conectado')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Conectar' })).toBeNull();
  });

  it('asks for the password before opening the Google account list', async () => {
    const { session } = await open();
    await connect();

    await fireEvent.press(choose());

    expect(await screen.findByText('Digite sua senha para vincular o Google.')).toBeTruthy();
    expect(google.presentExplicitSignIn).not.toHaveBeenCalled();
    expect(session.linkGoogle).not.toHaveBeenCalled();
  });

  it('shows nothing when the person closes the account list', async () => {
    google.presentExplicitSignIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
    const { session } = await open();
    await connect();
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
    await connect();
    await typePassword('minha-senha');
    jest.mocked(session.linkGoogle).mockRejectedValueOnce(refusal);

    await fireEvent.press(choose());

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('explains a problem of the device before reaching the API', async () => {
    google.presentExplicitSignIn.mockRejectedValueOnce(nativeError('DEVELOPER_ERROR'));
    const { session } = await open();
    await connect();
    await typePassword('minha-senha');

    await fireEvent.press(choose());

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
    expect(session.linkGoogle).not.toHaveBeenCalled();
  });

  it('only says so when both ways are already connected', async () => {
    await open({ signInMethods: async () => ({ password: true, google: true }) });

    expect(await screen.findByText('Conectado')).toBeTruthy();
    expect(screen.getAllByText('Você entra assim.')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Conectar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Trocar senha' })).toBeTruthy();
  });

  it('says it could not check how the account signs in, instead of offering a link that may fail', async () => {
    await open({
      signInMethods: async () => {
        throw new ApiError('network');
      },
    });

    expect(await screen.findByText(/Não foi possível conferir como você entra/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Conectar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Trocar senha' })).toBeNull();
  });
});

/** Conta criada pelo Google, sem senha: cria a senha no Perfil, e o Google confirma (ADR-038). */
describe('Criar senha na conta do Google, no Perfil', () => {
  async function onlyGoogle() {
    const view = await open({
      signInMethods: jest.fn(async () => ({ password: false, google: true })),
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Criar senha' }));
    return view;
  }

  async function typeNew(password: string, again = password) {
    await fireEvent.changeText(await screen.findByLabelText('Nova senha'), password);
    await fireEvent.changeText(screen.getByLabelText('Repita a nova senha'), again);
  }

  it('says that the account has no password yet, without showing the form', async () => {
    await open({ signInMethods: jest.fn(async () => ({ password: false, google: true })) });

    expect(await screen.findByText('Ainda sem senha.')).toBeTruthy();
    expect(screen.getByText('Conectado')).toBeTruthy();
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
  });

  it('asks for the password twice, for the e-mail of the account, and for Google to confirm', async () => {
    await onlyGoogle();

    expect(
      screen.getByText('Para entrar também com real@exemplo.invalid. O Google continua valendo.'),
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
