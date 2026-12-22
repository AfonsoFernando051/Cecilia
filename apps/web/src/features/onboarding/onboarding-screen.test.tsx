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
    expect(screen.getByText('Passo 1 de 9')).toBeTruthy();
  });

  it('walks through the main features, and back', async () => {
    const { user } = await show();
    const next = () => user.click(screen.getByRole('button', { name: 'Próximo' }));

    await user.click(screen.getByRole('button', { name: 'Conhecer o app' }));
    expect(heading()).toBe('O repertório de cada celebração');
    expect(screen.getByText('Momentos da missa')).toBeTruthy();
    await next();
    expect(heading()).toBe('Todas as cifras num só lugar');
    expect(screen.getByText('Músicas e artistas')).toBeTruthy();
    await next();
    expect(heading()).toBe('As suas listas para ensaiar');
    await next();
    expect(heading()).toBe('A cifra no seu tom');
    await next();
    expect(heading()).toBe('Do ensaio ao altar');
    expect(screen.getByText('Dar o tom')).toBeTruthy();
    await next();
    expect(heading()).toBe('Voz aquecida e em evolução');
    expect(screen.getByText('Trilhas para evoluir')).toBeTruthy();
    await next();
    expect(heading()).toBe('Instrumento afinado, tempo certo');
    expect(screen.getByText('Metrônomo')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(heading()).toBe('Voz aquecida e em evolução');
  });

  it('presents only the metronome where the tuner is off on the web', async () => {
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'off');
    const { user } = await show();
    await user.click(screen.getByRole('button', { name: 'Conhecer o app' }));

    for (let step = 2; step < 8; step++) {
      await user.click(screen.getByRole('button', { name: 'Próximo' }));
    }

    expect(heading()).toBe('O tempo certo da música');
    expect(screen.queryByText(/afinador/i)).toBeNull();
    vi.unstubAllEnvs();
  });

  it('skips to how to start', async () => {
    const { user } = await show();
    await user.click(screen.getByRole('button', { name: 'Conhecer o app' }));

    await user.click(screen.getByRole('button', { name: 'Pular' }));

    expect(heading()).toBe('Como você quer usar o Cecília?');
    expect(screen.getByText('Passo 9 de 9')).toBeTruthy();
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
