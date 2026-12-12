import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('../../features/tuner/tuner-screen', () => ({ TunerScreen: () => null }));

import Page from './page';

describe('/tuner page', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('renders while the tuner is on', () => {
    expect(() => Page()).not.toThrow();
  });

  it('is not found when the build switch is off', () => {
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'off');
    expect(() => Page()).toThrow('NEXT_NOT_FOUND');
  });
});
