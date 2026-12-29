import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserReadingInstrument } from './browser-reading-instrument';

describe('browserReadingInstrument', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('remembers the instrument of this browser', async () => {
    await expect(browserReadingInstrument.read()).resolves.toBeNull();

    await browserReadingInstrument.write('bass-5');

    await expect(browserReadingInstrument.read()).resolves.toBe('bass-5');
  });

  it('ignores a stored value it does not know', async () => {
    localStorage.setItem('@app:reading-instrument:v1', 'violin');

    await expect(browserReadingInstrument.read()).resolves.toBeNull();
  });

  it('refuses, for the choice to last only this visit, where the storage does not exist', async () => {
    vi.stubGlobal('localStorage', undefined);

    await expect(browserReadingInstrument.read()).rejects.toThrow();
    await expect(browserReadingInstrument.write('bass-4')).rejects.toThrow();
  });
});
