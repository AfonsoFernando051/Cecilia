import { afterEach, describe, expect, it, vi } from 'vitest';
import { tunerEnabled } from './tuner-enabled';

describe('tunerEnabled', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is on unless the build turns it off', () => {
    expect(tunerEnabled()).toBe(true);
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'on');
    expect(tunerEnabled()).toBe(true);
  });

  it('is off only when the build says "off"', () => {
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'off');
    expect(tunerEnabled()).toBe(false);
  });
});
