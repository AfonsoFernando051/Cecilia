import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { OnboardingGate } from './onboarding-gate';

const KEY = '@app:onboarding:welcome:v1';

describe('OnboardingGate (BR52)', () => {
  beforeEach(() => localStorage.clear());

  it('presents the app the first time, then goes to sign in and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = await renderApp(<OnboardingGate />, { userId: null });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Boas-vindas ao app do seu ministério de música',
      }),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Já tenho conta · Entrar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy();
    unmount();

    await renderApp(<OnboardingGate />, { userId: null });
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy();
  });

  it('goes to create the account with the chosen way to start', async () => {
    const user = userEvent.setup();
    await renderApp(<OnboardingGate />, { userId: null });

    await user.click(await screen.findByRole('button', { name: 'Conhecer o app' }));
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    await user.click(screen.getByRole('radio', { name: /Tenho um convite/ }));
    await user.click(screen.getByRole('button', { name: 'Criar conta e usar o convite' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/sign-up'));
    expect(localStorage.getItem(KEY)).toBe('seen');
    expect(localStorage.getItem('@app:onboarding:choice:v1')).toBe('invite');
  });

  it('shows the sign in at once to who has seen the presentation', async () => {
    localStorage.setItem(KEY, 'seen');
    await renderApp(<OnboardingGate />, { userId: null });

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy();
  });
});
