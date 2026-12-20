import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { OnboardingScreen } from './onboarding-screen';

const show = async () => {
  const onSignIn = vi.fn();
  const onFinish = vi.fn();
  await renderApp(<OnboardingScreen onSignIn={onSignIn} onFinish={onFinish} />, { userId: null });
  return { onSignIn, onFinish, user: userEvent.setup() };
};
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

describe('OnboardingScreen (BR52)', () => {
  it('opens with the icon and the idea of the app', async () => {
    await show();

    expect(
      screen.getByRole('img', { name: 'Ícone do Cecília: Santa Cecília ao órgão' }),
    ).toBeTruthy();
    expect(heading()).toBe('Boas-vindas ao app do seu ministério de música');
    expect(screen.getByText('Passo 1 de 6')).toBeTruthy();
  });

  it('walks through the main features, and back', async () => {
    const { user } = await show();

    await user.click(screen.getByRole('button', { name: 'Conhecer o app' }));
    expect(heading()).toBe('O repertório de cada celebração');
    expect(screen.getByText('Momentos da missa')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(heading()).toBe('A cifra no seu tom');
    await user.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(heading()).toBe('Do ensaio ao altar');
    await user.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(heading()).toBe('Voz aquecida, instrumento afinado');
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(heading()).toBe('Do ensaio ao altar');
  });

  it('skips to how to start', async () => {
    const { user } = await show();
    await user.click(screen.getByRole('button', { name: 'Conhecer o app' }));

    await user.click(screen.getByRole('button', { name: 'Pular' }));

    expect(heading()).toBe('Como você quer usar o Cecília?');
    expect(screen.getByText('Passo 6 de 6')).toBeTruthy();
  });

  it('leads who has an account to sign in', async () => {
    const { user, onSignIn } = await show();

    await user.click(screen.getByRole('button', { name: 'Já tenho conta · Entrar' }));

    expect(onSignIn).toHaveBeenCalled();
  });

  it('finishes with the chosen way to start', async () => {
    const { user, onFinish } = await show();
    await user.click(screen.getByRole('button', { name: 'Conhecer o app' }));
    await user.click(screen.getByRole('button', { name: 'Pular' }));

    const choices = screen.getByRole('radiogroup', { name: 'Como começar' });
    await user.click(within(choices).getByRole('radio', { name: /Criar um ministério/ }));
    await user.click(screen.getByRole('button', { name: 'Criar conta e o ministério' }));

    expect(onFinish).toHaveBeenCalledWith('create');
  });
});
