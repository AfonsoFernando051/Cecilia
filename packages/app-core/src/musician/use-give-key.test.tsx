import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ServicesProvider, type PlatformServices } from '../platform/services';
import { fakeVisibility } from '../test/fake-microphone';
import type { NotePlayer } from '../vocal/use-warmup-session';
import { useGiveKey } from './use-give-key';

function setup(initialKey = 'D') {
  const stop = vi.fn();
  const play = vi.fn<NotePlayer['play']>(() => stop);
  const visibility = fakeVisibility();
  const services = {
    api: {} as PlatformServices['api'],
    apiMode: 'demo',
    clock: () => new Date(0),
    createId: () => 'id',
    hashContent: (content) => content,
    openLink: () => Promise.resolve(),
    appVisibility: visibility.port,
  } satisfies PlatformServices;
  const player = { play };
  const view = renderHook((soundKey: string) => useGiveKey(soundKey, player), {
    initialProps: initialKey,
    wrapper: ({ children }: { children: ReactNode }) => (
      <ServicesProvider services={services}>{children}</ServicesProvider>
    ),
  });
  return { ...view, play, stop, visibility };
}

describe('useGiveKey', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sounds the chord of the key for two seconds', () => {
    const { result, play } = setup();
    expect(result.current.sounding).toBe(false);

    act(() => result.current.toggle());
    expect(play).toHaveBeenCalledWith([{ notes: [50, 54, 57], seconds: 2 }]);
    expect(result.current.sounding).toBe(true);

    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.sounding).toBe(false);
  });

  it('goes silent with a second touch', () => {
    const { result, play, stop } = setup();
    act(() => result.current.toggle());
    act(() => result.current.toggle());

    expect(stop).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledTimes(1);
    expect(result.current.sounding).toBe(false);
  });

  it('goes silent when the key changes, the app leaves the view or the screen closes', () => {
    const changed = setup();
    act(() => changed.result.current.toggle());
    changed.rerender('E');
    expect(changed.stop).toHaveBeenCalledTimes(1);
    expect(changed.result.current.sounding).toBe(false);

    const hidden = setup();
    act(() => hidden.result.current.toggle());
    act(() => hidden.visibility.hide());
    expect(hidden.stop).toHaveBeenCalledTimes(1);

    const closed = setup();
    act(() => closed.result.current.toggle());
    closed.unmount();
    expect(closed.stop).toHaveBeenCalledTimes(1);
  });
});
