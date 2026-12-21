import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ServicesProvider, type PlatformServices } from '../platform/services';
import { fakeVisibility } from '../test/fake-microphone';
import { useMetronome, type MetronomePlayer } from './use-metronome';

function setup() {
  const sound = { seconds: 0 };
  const stop = vi.fn();
  const start = vi.fn<MetronomePlayer['start']>(() => ({ position: () => sound.seconds, stop }));
  const visibility = fakeVisibility();
  const services = {
    api: {} as PlatformServices['api'],
    apiMode: 'demo',
    clock: () => new Date(),
    createId: () => 'id',
    hashContent: (content) => content,
    openLink: () => Promise.resolve(),
    appVisibility: visibility.port,
  } satisfies PlatformServices;
  const player = { start };
  const view = renderHook(() => useMetronome(player), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <ServicesProvider services={services}>{children}</ServicesProvider>
    ),
  });
  const hearUntil = (seconds: number) =>
    act(() => {
      sound.seconds = seconds;
      vi.advanceTimersByTime(50);
    });
  return { ...view, start, stop, visibility, hearUntil };
}

describe('useMetronome', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is silent until asked, at 80 bpm in four beats', () => {
    const { result, start } = setup();
    expect(result.current).toMatchObject({ bpm: 80, beats: 4, running: false, beat: null });
    expect(start).not.toHaveBeenCalled();

    act(() => result.current.toggle());
    expect(start).toHaveBeenCalledWith({ bpm: 80, beats: 4 });
    expect(result.current).toMatchObject({ running: true, beat: 0 });
  });

  it('shows the beat that is sounding, by the clock of the sound', () => {
    const { result, hearUntil } = setup();
    act(() => result.current.toggle());

    hearUntil(0.76);
    expect(result.current.beat).toBe(1);
    hearUntil(3.01);
    expect(result.current.beat).toBe(0);
  });

  it('goes silent with a second touch', () => {
    const { result, stop } = setup();
    act(() => result.current.toggle());
    act(() => result.current.toggle());

    expect(stop).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ running: false, beat: null });
  });

  it('changes the tempo while it sounds once the person settles, and stays inside the limits', () => {
    const { result, start, stop } = setup();
    act(() => result.current.toggle());
    act(() => result.current.setBpm(81));
    act(() => result.current.setBpm(82));
    expect(result.current.bpm).toBe(82);
    expect(start).toHaveBeenCalledTimes(1);

    act(() => vi.advanceTimersByTime(300));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(2);
    expect(start).toHaveBeenLastCalledWith({ bpm: 82, beats: 4 });

    act(() => result.current.setBpm(1000));
    expect(result.current.bpm).toBe(208);
  });

  it('does not start by itself when the tempo or the bar changes in silence', () => {
    const { result, start } = setup();
    act(() => result.current.setBpm(100));
    act(() => result.current.setBeats(3));
    act(() => vi.advanceTimersByTime(1000));
    expect(start).not.toHaveBeenCalled();

    act(() => result.current.toggle());
    expect(start).toHaveBeenCalledWith({ bpm: 100, beats: 3 });
  });

  it('stopping cancels a change of tempo that was about to sound', () => {
    const { result, start } = setup();
    act(() => result.current.toggle());
    act(() => result.current.setBpm(100));
    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(1000));
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('learns the tempo from the taps of the person', () => {
    const { result } = setup();
    act(() => result.current.tap());
    expect(result.current.bpm).toBe(80);
    act(() => vi.advanceTimersByTime(500));
    act(() => result.current.tap());
    expect(result.current.bpm).toBe(120);
  });

  it('goes silent when the app leaves the view or the screen closes, and does not come back alone', () => {
    const hidden = setup();
    act(() => hidden.result.current.toggle());
    act(() => hidden.visibility.hide());
    expect(hidden.stop).toHaveBeenCalledTimes(1);
    act(() => hidden.visibility.show());
    expect(hidden.result.current.running).toBe(false);
    expect(hidden.start).toHaveBeenCalledTimes(1);

    const closed = setup();
    act(() => closed.result.current.toggle());
    closed.unmount();
    expect(closed.stop).toHaveBeenCalledTimes(1);
  });
});
