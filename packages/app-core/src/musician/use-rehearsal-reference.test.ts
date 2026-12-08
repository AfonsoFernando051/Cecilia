import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { NetworkStatus } from '../platform/services';
import { renderCoreHook } from '../test/render-core-hook';
import { useRehearsalReference } from './use-rehearsal-reference';

const SPOTIFY = 'https://open.spotify.com/track/0123456789abcdefABCDEF';

function fakeNetwork(online = true) {
  const listeners = new Set<() => void>();
  let current = online;
  const status: NetworkStatus = {
    isOnline: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const set = (next: boolean) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  return { status, set };
}

describe('useRehearsalReference', () => {
  it('offers to open the link in its service', async () => {
    const openLink = vi.fn(() => Promise.resolve());
    const { result } = await renderCoreHook(() => useRehearsalReference(SPOTIFY), {
      services: { openLink },
    });

    expect(result.current).toMatchObject({
      label: 'Abrir no Spotify',
      offline: false,
      failure: null,
    });
    await act(() => result.current?.open());

    expect(openLink).toHaveBeenCalledWith(SPOTIFY);
  });

  it.each([null, undefined, 'https://example.test/video'])(
    'offers nothing for the link %j',
    async (url) => {
      const { result } = await renderCoreHook(() => useRehearsalReference(url));

      expect(result.current).toBeNull();
    },
  );

  it('is unavailable while the device knows it is offline', async () => {
    const network = fakeNetwork(false);
    const openLink = vi.fn(() => Promise.resolve());
    const { result } = await renderCoreHook(() => useRehearsalReference(SPOTIFY), {
      services: { openLink, network: network.status },
    });

    expect(result.current?.offline).toBe(true);
    await act(() => result.current?.open());
    expect(openLink).not.toHaveBeenCalled();

    act(() => network.set(true));
    expect(result.current?.offline).toBe(false);
  });

  it('is unavailable while the prototype simulates no connection', async () => {
    const { result, mock } = await renderCoreHook(() => useRehearsalReference(SPOTIFY));

    act(() => mock.controls.set({ offline: true }));

    expect(result.current?.offline).toBe(true);
  });

  it('explains a failure to open and clears it on the next success', async () => {
    const openLink = vi.fn(() => Promise.resolve());
    openLink.mockRejectedValueOnce(new Error('blocked'));
    const { result } = await renderCoreHook(() => useRehearsalReference(SPOTIFY), {
      services: { openLink },
    });

    await act(() => result.current?.open());
    expect(result.current?.failure).toBe('Não foi possível abrir o Spotify. Tente de novo.');

    await act(() => result.current?.open());
    expect(result.current?.failure).toBeNull();
  });
});
