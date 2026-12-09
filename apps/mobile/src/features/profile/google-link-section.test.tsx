/** Vincular o Google à conta, no Perfil, no modo real (ADR-029). */
import { ApiError } from '@missa/api-client';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { google, nativeError } from '../../test/google-signin-mock';
import { renderApp } from '../../test/render-app';
import { googleClientIds, renderRealApp } from '../../test/render-real-app';
import { ProfileScreen } from './profile-screen';

const title = () => screen.queryByText('Entrar com Google');
const choose = () => screen.getByRole('button', { name: 'Continuar com Google' });

async function open(overrides: Parameters<typeof renderRealApp>[1] = {}) {
  const view = await renderRealApp(<ProfileScreen />, overrides, { googleClientIds });
  await screen.findByText('real@exemplo.invalid');
  return view;
}

const typePassword = (value: string) =>
  fireEvent.changeText(screen.getByLabelText('Sua senha'), value);

describe('Entrar com Google, no Perfil', () => {
  it('asks for the password and the Google account of an account that signs in with a password', async () => {
    await open();

    expect(await screen.findByText('Entrar com Google')).toBeTruthy();
    expect(screen.getByLabelText('Sua senha')).toBeTruthy();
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
    await screen.findByText('Entrar com Google');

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

  it('explains how to add a password to an account that only has Google', async () => {
    await open({ signInMethods: async () => ({ password: false, google: true }) });

    expect(await screen.findByText(/Você entra com o Google/)).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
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
