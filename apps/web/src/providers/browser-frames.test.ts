import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserFrames } from './browser-frames';

afterEach(() => vi.restoreAllMocks());

describe('browserFrames', () => {
  it('asks the browser for the next frame and cancels it', () => {
    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const callback = vi.fn();

    expect(browserFrames.request(callback)).toBe(7);
    browserFrames.cancel(7);

    expect(request).toHaveBeenCalledWith(callback);
    expect(cancel).toHaveBeenCalledWith(7);
  });
});
