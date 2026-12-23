import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWakeLock } from './use-wake-lock';

function fakeWakeLock() {
  const sentinels: Array<{ release: ReturnType<typeof vi.fn> }> = [];
  const request = vi.fn(async (_type: string) => {
    const sentinel = { release: vi.fn().mockResolvedValue(undefined) };
    sentinels.push(sentinel);
    return sentinel;
  });
  vi.stubGlobal('navigator', { wakeLock: { request } });
  return { request, sentinels };
}

const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

afterEach(() => {
  setVisibility('visible');
  vi.unstubAllGlobals();
});

describe('useWakeLock', () => {
  it('keeps the screen on while mounted and lets it go on unmount', async () => {
    const lock = fakeWakeLock();

    const { unmount } = renderHook(() => useWakeLock());
    await waitFor(() => expect(lock.request).toHaveBeenCalledWith('screen'));
    unmount();

    await waitFor(() => expect(lock.sentinels[0]?.release).toHaveBeenCalled());
  });

  it('asks again when the page comes back, since the browser lets go when it hides', async () => {
    const lock = fakeWakeLock();
    renderHook(() => useWakeLock());
    await waitFor(() => expect(lock.request).toHaveBeenCalledTimes(1));

    setVisibility('hidden');
    setVisibility('visible');

    await waitFor(() => expect(lock.request).toHaveBeenCalledTimes(2));
  });

  it('does nothing where the browser has no wake lock', () => {
    vi.stubGlobal('navigator', {});

    expect(() => renderHook(() => useWakeLock()).unmount()).not.toThrow();
  });

  it('tolerates a refusal of the browser', async () => {
    const request = vi.fn().mockRejectedValue(new DOMException('low battery', 'NotAllowedError'));
    vi.stubGlobal('navigator', { wakeLock: { request } });

    renderHook(() => useWakeLock());

    await waitFor(() => expect(request).toHaveBeenCalled());
  });

  it('lets go of a lock that arrives after it became inactive', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    let grant: (sentinel: { release: typeof release }) => void = () => undefined;
    const request = vi.fn(() => new Promise((resolve) => (grant = resolve)));
    vi.stubGlobal('navigator', { wakeLock: { request } });
    const { rerender } = renderHook(({ active }) => useWakeLock(active), {
      initialProps: { active: true },
    });

    rerender({ active: false });
    grant({ release });

    await waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('asks for nothing while inactive, and lets go when it becomes inactive', async () => {
    const lock = fakeWakeLock();
    const { rerender } = renderHook(({ active }) => useWakeLock(active), {
      initialProps: { active: false },
    });
    setVisibility('hidden');
    setVisibility('visible');
    expect(lock.request).not.toHaveBeenCalled();

    rerender({ active: true });
    await waitFor(() => expect(lock.request).toHaveBeenCalledTimes(1));
    rerender({ active: false });

    await waitFor(() => expect(lock.sentinels[0]?.release).toHaveBeenCalled());
  });
});
