import type { Tone } from '@missa/chords';
import {
  stepsOf,
  type VocalExercise,
  type VocalTempo,
  type VoiceRange,
  type WarmupRoutine,
} from '@missa/domain';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ServicesProvider, type PlatformServices } from '../platform/services';
import { fakeVisibility } from '../test/fake-microphone';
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

function setup(id: WarmupRoutine | VocalExercise = 'scales', stretch?: number) {
  const fake = fakePlayer();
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
  const view = renderHook(
    (choices: { voice: VoiceRange; tempo: VocalTempo }) =>
      useWarmupSession({
        steps: stepsOf(id),
        ...(stretch === undefined ? {} : { stretch }),
        ...choices,
        player: fake.player,
      }),
    {
      initialProps: { voice: 'medium', tempo: 'normal' },
      wrapper: ({ children }: { children: ReactNode }) => (
        <ServicesProvider services={services}>{children}</ServicesProvider>
      ),
    },
  );
  return { ...fake, ...view, visibility };
}

/** Um segundo por vez: a tela se redesenha entre um e outro, como no aparelho. */
const seconds = (count: number) => {
  for (let left = count; left > 0; left -= 1) {
    act(() => vi.advanceTimersByTime(Math.min(1, left) * 1000));
  }
};
const firstNotes = (tones: readonly Tone[] | undefined) => tones?.[0]?.notes;
const lasting = (tones: readonly Tone[] | undefined) =>
  tones?.reduce((total, tone) => total + tone.seconds, 0);

describe('useWarmupSession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the first step and waits for the person to start', () => {
    const { result, play } = setup('quick');

    seconds(5);

    expect(result.current.step).toMatchObject({
      exercise: 'breathing',
      position: 1,
      elapsed: 0,
      remaining: 45,
      sung: false,
      cue: null,
    });
    expect(result.current).toMatchObject({ total: 4, running: false, started: false });
    expect(play).not.toHaveBeenCalled();
  });

  it('tells how long the person practiced, without what was skipped', () => {
    const { result } = setup('quick');
    act(() => result.current.toggle());
    seconds(10);
    act(() => result.current.skip());
    seconds(5);

    expect(result.current.practiced).toBe(15);
  });

  it('ends without a step', () => {
    const { result } = setup();

    act(() => result.current.skip());

    expect(result.current.step).toBeNull();
    expect(result.current.running).toBe(false);
  });

  describe('the sound that guides', () => {
    it('starts with the time and follows each new key by itself', () => {
      const { result, play, stops } = setup();
      act(() => result.current.toggle());
      expect(firstNotes(play.mock.lastCall?.[0])).toEqual([55, 59, 62]);

      seconds(15);

      expect(play).toHaveBeenCalledTimes(2);
      expect(firstNotes(play.mock.lastCall?.[0])).toEqual([56, 60, 63]);
      expect(stops[0]).toHaveBeenCalledTimes(1);
    });

    it('does not sound in an exercise without singing', () => {
      const { result, play } = setup('breathing');
      act(() => result.current.toggle());

      seconds(20);

      expect(play).not.toHaveBeenCalled();
      expect(result.current.step?.cue).toBeNull();
    });

    it('says when to listen, to get ready, to sing and to rest, with the note of the moment', () => {
      const { result } = setup();
      act(() => result.current.toggle());

      seconds(0.01);
      expect(result.current.step?.cue).toEqual({ part: 'listen', note: null });
      seconds(1.2);
      expect(result.current.step?.cue).toEqual({ part: 'listen', note: 55 });
      seconds(5.4);
      expect(result.current.step?.cue).toEqual({ part: 'ready', note: null });
      seconds(1.2);
      expect(result.current.step?.cue).toEqual({ part: 'sing', note: 55 });
      seconds(0.6);
      expect(result.current.step?.cue).toEqual({ part: 'sing', note: 57 });
      seconds(4.8);
      expect(result.current.step?.cue).toEqual({ part: 'rest', note: null });
    });

    it('names the note to sing even when it does not sound, and lets the person check', () => {
      const { result } = setup('echo');
      act(() => result.current.toggle());

      seconds(0.01);
      seconds(5.4);
      expect(result.current.step?.cue).toEqual({ part: 'sing', note: 55 });
      seconds(3);
      expect(result.current.step?.cue).toEqual({ part: 'check', note: 55 });
    });

    it('reaches past the ceiling only with the range already earned', () => {
      const highestOf = (stretch?: number) => {
        const { result, play } = setup('light-high', stretch);
        act(() => result.current.toggle());
        seconds(59);
        return Math.max(...play.mock.calls.flatMap(([tones]) => tones.flatMap((t) => t.notes)));
      };

      expect(highestOf(0)).toBe(70);
      expect(highestOf(4)).toBeGreaterThan(70);
    });

    it('continues from where it paused', () => {
      const { result, play } = setup();
      act(() => result.current.toggle());
      seconds(7);
      act(() => result.current.toggle());
      expect(result.current.step?.cue).toBeNull();

      act(() => result.current.toggle());

      expect(lasting(play.mock.lastCall?.[0])).toBeCloseTo(8, 6);
    });

    it('rests when the time left does not fit another key', () => {
      const { result, play, rerender } = setup();
      rerender({ voice: 'medium', tempo: 'slow' });
      act(() => result.current.toggle());

      // Lento, cada tom leva 18 s: três cabem em 60 s, e sobram 6 s.
      seconds(55);

      expect(play).toHaveBeenCalledTimes(3);
      expect(result.current.step?.cue).toEqual({ part: 'rest', note: null });
    });
  });

  describe('listening before starting', () => {
    it('plays the chord and the pattern once, one sound at a time', () => {
      const { result, play, stops } = setup();

      act(() => result.current.listen());
      expect(play.mock.lastCall?.[0]).toHaveLength(10);

      act(() => result.current.listen());
      expect(stops[0]).toHaveBeenCalledTimes(1);
      expect(stops[1]).not.toHaveBeenCalled();
    });

    it('gives way to the guide when the person starts', () => {
      const { result, play, stops } = setup();
      act(() => result.current.listen());

      act(() => result.current.toggle());

      expect(stops[0]).toHaveBeenCalledTimes(1);
      expect(play).toHaveBeenCalledTimes(2);
    });
  });

  it.each<[string, (view: ReturnType<typeof setup>) => void]>([
    ['pausing', ({ result }) => act(() => result.current.toggle())],
    ['skipping', ({ result }) => act(() => result.current.skip())],
    ['changing the voice', ({ rerender }) => rerender({ voice: 'low', tempo: 'normal' })],
    ['changing the tempo', ({ rerender }) => rerender({ voice: 'medium', tempo: 'fast' })],
    ['leaving the screen', ({ unmount }) => unmount()],
    ['the app goes to the background', ({ visibility }) => act(() => visibility.hide())],
  ])('silences the notes when %s', (_, leave) => {
    const view = setup();
    act(() => view.result.current.toggle());

    leave(view);

    expect(view.stops[0]).toHaveBeenCalledTimes(1);
  });

  it('stays paused after coming back from the background', () => {
    const { result, visibility } = setup();
    act(() => result.current.toggle());
    seconds(3);

    act(() => visibility.hide());
    act(() => visibility.show());
    seconds(5);

    expect(result.current).toMatchObject({ running: false, started: true });
    expect(result.current.step?.elapsed).toBe(3);
  });
});
