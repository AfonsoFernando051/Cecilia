import { describe, expect, it } from 'vitest';
import { homeTourSteps } from './home-tour-steps';

const everything = { catalog: true, liturgy: true, downloads: true };
const names = (...args: Parameters<typeof homeTourSteps>) =>
  homeTourSteps(...args).map(({ name }) => name);

describe('homeTourSteps', () => {
  it('goes from the welcome through every section to how to start', () => {
    expect(names({ features: everything, tuner: true })).toEqual([
      'welcome',
      'space',
      'events',
      'calendar',
      'library',
      'playlists',
      'downloads',
      'instrument',
      'vocal',
      'team',
      'profile',
      'start',
    ]);
  });

  it('skips the areas that are off (ADR-013)', () => {
    const features = { catalog: false, liturgy: false, downloads: false };

    expect(names({ features, tuner: true })).toEqual([
      'welcome',
      'space',
      'events',
      'instrument',
      'vocal',
      'team',
      'profile',
      'start',
    ]);
  });

  it('highlights the metronome where the tuner is off', () => {
    const target = (tuner: boolean) =>
      homeTourSteps({ features: everything, tuner }).find(({ name }) => name === 'instrument')
        ?.target;

    expect(target(true)).toContain('/tuner');
    expect(target(false)).toContain('/metronome');
  });
});
