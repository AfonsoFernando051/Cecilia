import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserChordShapes } from './browser-chord-shapes';

describe('browserChordShapes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('remembers the shapes chosen in this browser', async () => {
    await expect(browserChordShapes.read()).resolves.toBeNull();

    await browserChordShapes.write({ e: 'x-7-9-9-9-7' });

    await expect(browserChordShapes.read()).resolves.toEqual({ e: 'x-7-9-9-9-7' });
  });

  it('refuses, for the choice to last only this visit, where the storage does not exist', async () => {
    vi.stubGlobal('localStorage', undefined);

    await expect(browserChordShapes.read()).rejects.toThrow();
    await expect(browserChordShapes.write({})).rejects.toThrow();
  });
});
