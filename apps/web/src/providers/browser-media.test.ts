import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserNetwork, openInNewTab } from './browser-media';

const URL = 'https://youtu.be/abcDEF12_-3';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('openInNewTab', () => {
  it('opens the address in a tab that cannot reach back into the app', async () => {
    const tab = { opener: window as unknown, location: { replace: vi.fn() } };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);

    await openInNewTab(URL);

    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(tab.opener).toBeNull();
    expect(tab.location.replace).toHaveBeenCalledWith(URL);
  });

  it('fails when the browser does not open the tab', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);

    await expect(openInNewTab(URL)).rejects.toThrow('tab-not-opened');
  });
});

describe('browserNetwork', () => {
  it('reports what the browser knows and each change', () => {
    const listener = vi.fn();
    const stop = browserNetwork.subscribe(listener);
    expect(browserNetwork.isOnline()).toBe(true);

    vi.stubGlobal('navigator', { onLine: false });
    window.dispatchEvent(new Event('offline'));
    expect(browserNetwork.isOnline()).toBe(false);
    window.dispatchEvent(new Event('online'));
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    window.dispatchEvent(new Event('online'));
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
