/** Entrar e criar conta com o Google, na web (ADR-029). */
import { ApiError } from '@missa/api-client';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeGoogleWeb } from '../../test/fake-google';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { SignInScreen, SignUpScreen } from './auth-screens';

const signedOut = { me: async () => null };
const host = () => screen.queryByTestId('google-button');
const anyProblem = /Google (não|está)|continuar com Google\.|conta Google|Já existe/;

describe.each([
  ['sign-in', <SignInScreen key="in" />],
  ['sign-up', <SignUpScreen key="up" />],
])('Google on the %s screen', (_, ui) => {
  it('draws the button of Google where the environment has a client ID', () => {
    const google = fakeGoogleWeb();

    renderRealApp(ui, signedOut, { google: google.web });

    expect(host()?.dataset.drawn).toBe('true');
    expect(google.drawn()).toBe(1);
  });

  it('keeps the frame of Google in its own light scheme, also over a dark page', () => {
    renderRealApp(ui, signedOut, { google: fakeGoogleWeb().web });

    // Com o esquema escuro da página em volta, o navegador pintaria um fundo branco no quadro.
    expect(host()?.classList.contains('scheme-light')).toBe(true);
  });

  it('is not offered without a client ID', () => {
    renderRealApp(ui, signedOut);

    expect(host()).toBeNull();
  });

  it('is not offered in the demonstration', async () => {
    await renderApp(ui, { userId: null });

    expect(host()).toBeNull();
  });

  it('sends the token to the API and goes home', async () => {
    const google = fakeGoogleWeb();
    const { session } = renderRealApp(ui, signedOut, { google: google.web });

    await google.deliver('token-do-google');

    await waitFor(() => expect(session.signInWithGoogle).toHaveBeenCalledWith('token-do-google'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByText(anyProblem)).toBeNull();
  });

  it('removes the button when the screen is left', () => {
    const google = fakeGoogleWeb();
    const view = renderRealApp(ui, signedOut, { google: google.web });

    view.unmount();

    expect(google.removed()).toBe(1);
  });

  it('tells the person to use the access they already have for that e-mail', async () => {
    const google = fakeGoogleWeb();
    renderRealApp(
      ui,
      {
        ...signedOut,
        signInWithGoogle: async () => {
          throw new ApiError('conflict', 'email_in_use');
        },
      },
      { google: google.web },
    );

    await google.deliver('token-do-google');

    expect(await screen.findByText(/no Perfil, vincule o Google/)).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('explains when Google cannot be loaded', async () => {
    const google = fakeGoogleWeb();
    renderRealApp(ui, signedOut, { google: google.web });

    await google.fail();

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
  });

  it('explains a refused credential', async () => {
    const google = fakeGoogleWeb();
    renderRealApp(
      ui,
      {
        ...signedOut,
        signInWithGoogle: async () => {
          throw new ApiError('unauthorized', 'invalid_google_credential');
        },
      },
      { google: google.web },
    );

    await google.deliver('token-vencido');

    expect(
      await screen.findByText('O Google não confirmou sua conta. Tente de novo.'),
    ).toBeTruthy();
  });
});
