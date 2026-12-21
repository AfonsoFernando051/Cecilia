import type { VoiceRange, WarmupExercise, WarmupRoutine } from '@missa/domain';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWarmupSession, type NotePlayer } from './use-warmup-session';

function fakePlayer() {
  const stops: ReturnType<typeof vi.fn>[] = [];
  const play = vi.fn<NotePlayer['play']>(() => {
    const stop = vi.fn();
    stops.push(stop);
    return stop;
  });
  return { player: { play }, play, stops };
}

function setup(id: WarmupRoutine | WarmupExercise = 'scales') {
  const fake = fakePlayer();
  const view = renderHook(
    ({ voice }: { voice: VoiceRange }) => useWarmupSession({ id, voice, player: fake.player }),
    { initialProps: { voice: 'medium' } },
  );
  return { ...fake, ...view };
}

const seconds = (count: number) => act(() => vi.advanceTimersByTime(count * 1000));

describe('useWarmupSession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the first step and waits for the person to start', () => {
    const { result } = setup('quick');

    seconds(5);

    expect(result.current.step).toMatchObject({
      exercise: 'breathing',
      position: 1,
      elapsed: 0,
      remaining: 45,
      notes: [],
    });
    expect(result.current).toMatchObject({ total: 4, running: false, started: false });
  });

  it('counts the time and changes the notes at each repetition', () => {
    const { result } = setup();
    act(() => result.current.toggle());

    seconds(15);

    expect(result.current.step).toMatchObject({ elapsed: 15, remaining: 45 });
    expect(result.current.step?.notes[0]).toBe(56);
  });

  it('ends without a step', () => {
    const { result } = setup();

    act(() => result.current.skip());

    expect(result.current.step).toBeNull();
    expect(result.current.running).toBe(false);
  });

  it('plays the notes of the moment, one sound at a time', () => {
    const { result, play, stops } = setup();

    act(() => result.current.listen());
    expect(play).toHaveBeenLastCalledWith([55, 57, 59, 60, 62, 60, 59, 57, 55], expect.any(Number));

    act(() => result.current.listen());
    expect(stops[0]).toHaveBeenCalledTimes(1);
    expect(stops[1]).not.toHaveBeenCalled();
  });

  it.each<[string, (view: ReturnType<typeof setup>) => void]>([
    ['pausing', ({ result }) => act(() => result.current.toggle())],
    ['skipping', ({ result }) => act(() => result.current.skip())],
    ['changing the voice', ({ rerender }) => rerender({ voice: 'low' })],
    ['leaving the screen', ({ unmount }) => unmount()],
  ])('silences the notes when %s', (_, leave) => {
    const view = setup();
    act(() => view.result.current.toggle());
    act(() => view.result.current.listen());

    leave(view);

    expect(view.stops[0]).toHaveBeenCalledTimes(1);
  });
});
