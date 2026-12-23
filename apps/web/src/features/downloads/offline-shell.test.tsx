import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineShell } from './offline-shell';

describe('OfflineShell', () => {
  const register = vi.fn().mockResolvedValue(undefined);
  beforeEach(() => {
    register.mockClear();
    vi.stubEnv('OFFLINE_SHELL_RELEASE', 'r1');
    Object.defineProperty(navigator, 'serviceWorker', { value: { register }, configurable: true });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('registers the worker with the tuner by default', () => {
    render(<OfflineShell />);

    expect(register).toHaveBeenCalledWith('/offline-worker.js?release=r1');
  });

  it('tells the worker there is no tuner when the build switch is off', () => {
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'off');
    render(<OfflineShell />);

    expect(register).toHaveBeenCalledWith('/offline-worker.js?release=r1&tuner=off');
  });
});
