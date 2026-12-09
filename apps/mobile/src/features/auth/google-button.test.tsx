/** "Continuar com Google" nas telas de entrada e cadastro, no modo real (ADR-012). */
import { ApiError } from '@missa/api-client';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { google, nativeError } from '../../test/google-signin-mock';
import { renderApp } from '../../test/render-app';
import { googleClientIds, renderRealApp } from '../../test/render-real-app';
import { SignInScreen } from './sign-in-screen';
import { SignUpScreen } from './sign-up-screen';

const button = () => screen.queryByRole('button', { name: 'Continuar com Google' });
const anyProblem = /Google (não|está)|continuar com Google\.|Google Play|conta Google|Já existe/;

const signedOut = { me: async () => null };

async function pressing(overrides: Parameters<typeof renderRealApp>[1] = {}) {
  const view = await renderRealApp(
    <SignInScreen />,
    { ...signedOut, ...overrides },
    { googleClientIds },
  );
  await fireEvent.press(await screen.findByRole('button', { name: 'Continuar com Google' }));
  return view;
}

/** Espera o pedido terminar: o botão volta a aceitar toques. */
const finished = () =>
  waitFor(() => expect(button()?.props.accessibilityState.disabled).toBe(false));

describe('Continuar com Google', () => {
  it.each([
    ['sign-in', <SignInScreen key="in" />],
    ['sign-up', <SignUpScreen key="up" />],
  ])('is offered on the %s screen', async (_, ui) => {
    await renderRealApp(ui, signedOut, { googleClientIds });

    expect(await screen.findByRole('button', { name: 'Continuar com Google' })).toBeTruthy();
  });

  it('carries the Google logo, which the brand rules require next to the text', async () => {
    await renderRealApp(<SignInScreen />, signedOut, { googleClientIds });

    expect(await screen.findByTestId('google-logo')).toBeTruthy();
  });

  it('is not offered without the client IDs', async () => {
    await renderRealApp(<SignInScreen />, signedOut);

    expect(button()).toBeNull();
  });

  it('is not offered in the demonstration', async () => {
    await renderApp(<SignInScreen />, { userId: null });

    expect(button()).toBeNull();
  });

  it('sends the Google token to the API and forgets the Google session', async () => {
    const { session } = await pressing();

    await waitFor(() => expect(session.signInWithGoogle).toHaveBeenCalledWith('token-do-google'));
    expect(google.configure).toHaveBeenCalledWith(googleClientIds);
    expect(google.signOut).toHaveBeenCalled();
    await finished();
    expect(screen.queryByText(anyProblem)).toBeNull();
  });

  it('goes on even if the device cannot forget the Google session', async () => {
    google.signOut.mockImplementationOnce(async () => {
      throw nativeError('SIGN_OUT_FAILED');
    });

    const { session } = await pressing();

    await waitFor(() => expect(session.signInWithGoogle).toHaveBeenCalled());
  });

  it.each([
    [
      'closes the account list',
      () => google.presentExplicitSignIn.mockResolvedValueOnce({ type: 'cancelled', data: null }),
    ],
    [
      'cancels in a way reported as an error',
      () => google.presentExplicitSignIn.mockRejectedValueOnce(nativeError('SIGN_IN_CANCELLED')),
    ],
  ])('shows no error when the person %s', async (_, give) => {
    give();

    const { session } = await pressing();

    await waitFor(() => expect(google.presentExplicitSignIn).toHaveBeenCalled());
    await finished();
    expect(session.signInWithGoogle).not.toHaveBeenCalled();
    expect(screen.queryByText(anyProblem)).toBeNull();
  });

  it.each([
    [
      'Play Services is missing',
      () =>
        google.checkPlayServices.mockRejectedValueOnce(nativeError('PLAY_SERVICES_NOT_AVAILABLE')),
      /Google Play Services/,
    ],
    [
      'the phone has no Google account',
      () =>
        google.presentExplicitSignIn.mockResolvedValueOnce({
          type: 'noSavedCredentialFound',
          data: null,
        }),
      /Adicione uma conta Google/,
    ],
    [
      'the app is not set up correctly',
      () => google.presentExplicitSignIn.mockRejectedValueOnce(nativeError('DEVELOPER_ERROR')),
      /Não foi possível continuar com Google/,
    ],
    [
      'Google answers without a token',
      () =>
        google.presentExplicitSignIn.mockResolvedValueOnce({
          type: 'success',
          data: { idToken: '' },
        }),
      /Não foi possível continuar com Google/,
    ],
  ])('explains in Portuguese when %s', async (_, fail, message) => {
    fail();

    const { session } = await pressing();

    expect(await screen.findByText(message)).toBeTruthy();
    expect(session.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('tells the person to use the access they already have for that e-mail', async () => {
    await pressing({
      signInWithGoogle: async () => {
        throw new ApiError('conflict', 'email_in_use');
      },
    });

    expect(
      await screen.findByText(/Já existe uma conta com este e-mail. Entre com e-mail e senha/),
    ).toBeTruthy();
  });
});
