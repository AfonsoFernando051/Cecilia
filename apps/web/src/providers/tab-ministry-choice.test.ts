import { afterEach, describe, expect, it, vi } from 'vitest';
import { tabMinistryChoice } from './tab-ministry-choice';

describe('tabMinistryChoice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('keeps the ministry of this tab, and forgets it', () => {
    expect(tabMinistryChoice.read()).toBeNull();
    tabMinistryChoice.write('ministry-1');
    expect(tabMinistryChoice.read()).toBe('ministry-1');
    tabMinistryChoice.write(null);
    expect(tabMinistryChoice.read()).toBeNull();
  });

  it('goes on without it where the storage does not exist or refuses', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(() => tabMinistryChoice.write('ministry-1')).not.toThrow();
    expect(tabMinistryChoice.read()).toBeNull();
  });
});
