/**
 * Apresentação para quem abre o Cecília pela primeira vez (BR52): a ideia do app, as principais
 * funcionalidades e como começar. Os textos ficam no catálogo; aqui, a ordem e o destino.
 */
export const ONBOARDING_STEPS = [
  'welcome',
  'setlists',
  'library',
  'playlists',
  'chords',
  'stage',
  'warmup',
  'instrument',
  'start',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_CHOICES = ['invite', 'create', 'explore'] as const;
export type OnboardingChoice = (typeof ONBOARDING_CHOICES)[number];

export const isOnboardingChoice = (value: unknown): value is OnboardingChoice =>
  (ONBOARDING_CHOICES as readonly unknown[]).includes(value);

/**
 * Para onde ir depois de entrar na conta: o convite e o ministério novo passam pela tela de
 * entrar ou criar um ministério; quem explora sozinho vai ao Início, no espaço pessoal.
 */
export function afterOnboarding(choice: OnboardingChoice | null): 'join' | 'home' {
  return choice === 'invite' || choice === 'create' ? 'join' : 'home';
}
