import { afterOnboarding, isOnboardingChoice, type OnboardingChoice } from '@missa/domain';

/**
 * A apresentação vista e a escolha de como começar, neste navegador (BR52). Sem armazenamento
 * (navegação privada restrita), a apresentação volta na próxima visita, e a escolha se perde:
 * quem entra vai ao Início, de onde também se chega a um ministério.
 */
const SEEN_KEY = '@app:onboarding:welcome:v1';
const CHOICE_KEY = '@app:onboarding:choice:v1';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Ver acima.
  }
}

export const hasSeenOnboarding = (): boolean => read(SEEN_KEY) === 'seen';
export const markOnboardingSeen = () => write(SEEN_KEY, 'seen');
export const saveOnboardingChoice = (choice: OnboardingChoice) => write(CHOICE_KEY, choice);

/** Para onde ir ao entrar na conta. A escolha vale uma vez: lida, sai do navegador. */
export function destinationAfterAuth(): string {
  const stored = read(CHOICE_KEY);
  write(CHOICE_KEY, null);
  const choice = isOnboardingChoice(stored) ? stored : null;
  return afterOnboarding(choice) === 'join' ? '/ministries/join' : '/';
}
