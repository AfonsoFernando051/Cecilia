import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { NetworkStatus } from '../platform/services';
import { renderCoreHook } from '../test/render-core-hook';
import { useListenLinks } from './use-listen-links';

const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
const SPOTIFY = 'https://open.spotify.com/track/0123456789abcdefABCDEF';
const links = { youtube: YOUTUBE, spotify: SPOTIFY };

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

describe('useListenLinks', () => {
  it('offers one action for each service the song has', async () => {
    const openLink = vi.fn(() => Promise.resolve());
    const { result } = await renderCoreHook(() => useListenLinks(links), {
      services: { openLink },
    });

    expect(result.current).toMatchObject({
      offline: false,
      failure: null,
      actions: [{ label: 'Abrir no YouTube' }, { label: 'Abrir no Spotify' }],
    });
    await act(() => result.current?.actions[1]?.open());

    expect(openLink).toHaveBeenCalledWith(SPOTIFY);
  });

  it.each([
    undefined,
    { youtube: null, spotify: null },
    { youtube: 'https://example.test/video', spotify: null },
  ])('offers nothing for %j', async (nothing) => {
    const { result } = await renderCoreHook(() => useListenLinks(nothing));

    expect(result.current).toBeNull();
  });

  it('is unavailable while the device knows it is offline', async () => {
    const network = fakeNetwork(false);
    const openLink = vi.fn(() => Promise.resolve());
    const { result } = await renderCoreHook(() => useListenLinks(links), {
      services: { openLink, network: network.status },
    });

    expect(result.current?.offline).toBe(true);
    await act(() => result.current?.actions[0]?.open());
    expect(openLink).not.toHaveBeenCalled();

    act(() => network.set(true));
    expect(result.current?.offline).toBe(false);
  });

  it('is unavailable while the prototype simulates no connection', async () => {
    const { result, mock } = await renderCoreHook(() => useListenLinks(links));

    act(() => mock.controls.set({ offline: true }));

    expect(result.current?.offline).toBe(true);
  });

  it('names the service that failed to open and clears it on the next success', async () => {
    const openLink = vi.fn(() => Promise.resolve());
    openLink.mockRejectedValueOnce(new Error('blocked'));
    const { result } = await renderCoreHook(() => useListenLinks(links), {
      services: { openLink },
    });

    await act(() => result.current?.actions[1]?.open());
    expect(result.current?.failure).toBe('Não foi possível abrir o Spotify. Tente de novo.');

    await act(() => result.current?.actions[0]?.open());
    expect(result.current?.failure).toBeNull();
  });
});
