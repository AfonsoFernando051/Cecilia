import { describe, expect, it } from 'vitest';
import { ONBOARDING_STEPS, afterOnboarding, isOnboardingChoice } from './onboarding';

describe('onboarding', () => {
  it('walks through the idea of the app and its main features, ending with how to start', () => {
    expect(ONBOARDING_STEPS).toEqual([
      'welcome',
      'setlists',
      'library',
      'playlists',
      'chords',
      'stage',
      'warmup',
      'instrument',
      'start',
    ]);
  });

  it('leads who has an invite or wants a ministry to joining or creating one, after the account', () => {
    expect(afterOnboarding('invite')).toBe('join');
    expect(afterOnboarding('create')).toBe('join');
  });

  it('leads who explores alone to the home, in the personal space', () => {
    expect(afterOnboarding('explore')).toBe('home');
    expect(afterOnboarding(null)).toBe('home');
  });

  it('recognizes only the choices it offers, so a stored value can be trusted', () => {
    expect(isOnboardingChoice('create')).toBe(true);
    expect(isOnboardingChoice('admin')).toBe(false);
    expect(isOnboardingChoice(null)).toBe(false);
  });
});
