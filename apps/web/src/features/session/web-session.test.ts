import { afterEach, describe, expect, it, vi } from 'vitest';
import { readCsrfToken, runExclusive } from './web-session';

afterEach(() => {
  document.cookie = 'mm_csrf=; Max-Age=0; Path=/';
  vi.unstubAllGlobals();
});

describe('readCsrfToken', () => {
  it('reads the anti-CSRF cookie among the others', () => {
    document.cookie = 'tema=escuro; Path=/';
    document.cookie = 'mm_csrf=abc-123_x; Path=/';

    expect(readCsrfToken()).toBe('abc-123_x');
  });

  it('answers null without a session', () => {
    expect(readCsrfToken()).toBeNull();
  });
});

describe('runExclusive', () => {
  it('holds a lock shared by the tabs of the browser while renewing', async () => {
    const request = vi.fn(async (_name: string, work: () => Promise<string>) => work());
    vi.stubGlobal('navigator', { locks: { request } });

    await expect(runExclusive(async () => 'feito')).resolves.toBe('feito');

    expect(request).toHaveBeenCalledWith('missa-session-renewal', expect.any(Function));
  });

  it('runs one renewal at a time where the browser has no locks', async () => {
    vi.stubGlobal('navigator', {});
    const order: string[] = [];
    const work = (name: string) => async () => {
      order.push(`início ${name}`);
      await Promise.resolve();
      order.push(`fim ${name}`);
    };

    await Promise.all([runExclusive(work('a')), runExclusive(work('b'))]);

    expect(order).toEqual(['início a', 'fim a', 'início b', 'fim b']);
  });
});
