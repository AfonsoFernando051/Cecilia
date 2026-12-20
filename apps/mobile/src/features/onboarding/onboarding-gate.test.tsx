import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { OnboardingGate } from './onboarding-gate';

const SEEN = '@app:onboarding:welcome:v1';
const CHOICE = '@app:onboarding:choice:v1';
const heading = () => screen.getByRole('header').props.children;

describe('OnboardingGate (BR52)', () => {
  beforeEach(() => AsyncStorage.clear());

  it('presents the idea of the app on the first open', async () => {
    await renderApp(<OnboardingGate />, { userId: null });

    expect(
      await screen.findByRole('header', { name: 'Boas-vindas ao app do seu ministério de música' }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Ícone do Cecília: Santa Cecília ao órgão')).toBeTruthy();
    expect(screen.getByText('Passo 1 de 6')).toBeTruthy();
  });

  it('walks through the main features, back and skipping to how to start', async () => {
    await renderApp(<OnboardingGate />, { userId: null });

    await fireEvent.press(await screen.findByRole('button', { name: 'Conhecer o app' }));
    expect(heading()).toBe('O repertório de cada celebração');
    expect(screen.getByText('Momentos da missa')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo' }));
    expect(heading()).toBe('A cifra no seu tom');
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(heading()).toBe('O repertório de cada celebração');
    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    expect(heading()).toBe('Como você quer usar o Cecília?');
  });

  it('leads who has an account to sign in, and remembers it', async () => {
    const { unmount } = await renderApp(<OnboardingGate />, { userId: null });

    await fireEvent.press(await screen.findByRole('button', { name: 'Já tenho conta · Entrar' }));

    expect(await screen.findByRole('header', { name: 'Entrar' })).toBeTruthy();
    expect(await AsyncStorage.getItem(SEEN)).toBe('seen');
    await unmount();
    await renderApp(<OnboardingGate />, { userId: null });
    expect(await screen.findByRole('header', { name: 'Entrar' })).toBeTruthy();
  });

  it('goes to create the account with the chosen way to start', async () => {
    await renderApp(<OnboardingGate />, { userId: null });

    await fireEvent.press(await screen.findByRole('button', { name: 'Conhecer o app' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    await fireEvent.press(screen.getByRole('radio', { name: /Criar um ministério/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta e o ministério' }));

    expect(router.push).toHaveBeenCalledWith('/sign-up');
    expect(await AsyncStorage.getItem(CHOICE)).toBe('create');
    expect(await AsyncStorage.getItem(SEEN)).toBe('seen');
  });
});
