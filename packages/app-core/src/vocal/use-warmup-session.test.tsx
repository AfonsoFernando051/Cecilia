import type { Tone } from '@missa/chords';
import { syntheticVoice, vibratoAt } from '@missa/chords/testing';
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
import {
  ServicesProvider,
  type MicrophoneSource,
  type PlatformServices,
} from '../platform/services';
import { fakeMicrophone, fakeVisibility } from '../test/fake-microphone';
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

function setup(
  id: WarmupRoutine | VocalExercise = 'scales',
  stretch?: number,
  microphone?: MicrophoneSource,
) {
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
    microphone,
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

    it('guides the breath by phase and count, only while the time runs', () => {
      const { result } = setup('breathing');
      expect(result.current.step?.breath).toBeNull();
      act(() => result.current.toggle());
      expect(result.current.step?.breath).toEqual({ part: 'in', count: 1 });
      seconds(9);
      expect(result.current.step?.breath).toEqual({ part: 'out', count: 2 });
      act(() => result.current.toggle());
      expect(result.current.step?.breath).toBeNull();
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

  describe('listening to the voice', () => {
    /** Um tom das escalas dura 15 s: 6,6 s a ouvir, 1,2 s de acorde, 5,4 s a cantar e o respiro. */
    const SING_START = 7.8;
    const NOTE = 0.6;
    const SCALE = [55, 57, 59, 60, 62, 60, 59, 57, 55];

    async function listening(id: VocalExercise = 'scales') {
      const microphone = fakeMicrophone();
      const view = setup(id, undefined, microphone.source);
      act(() => view.result.current.voice.turnOn());
      await act(async () => microphone.last().allow());
      return { ...view, microphone };
    }

    /** Alguém canta, em tempo real, enquanto o relógio anda. */
    function sing(
      microphone: ReturnType<typeof fakeMicrophone>,
      pitchAt: (second: number) => number | null,
      lasting: number,
    ) {
      const blocks = syntheticVoice({ pitchAt, seconds: lasting, blockSize: 4800 });
      for (const block of blocks) {
        act(() => {
          vi.advanceTimersByTime(100);
          microphone.last().deliver(block);
        });
      }
    }

    it('asks for the microphone only when the person turns it on, and lets it go', async () => {
      const microphone = fakeMicrophone();
      const { result } = setup('scales', undefined, microphone.source);
      expect(result.current.voice).toMatchObject({ available: true, status: 'off' });
      expect(microphone.start).not.toHaveBeenCalled();

      act(() => result.current.voice.turnOn());
      expect(result.current.voice.status).toBe('starting');
      await act(async () => microphone.last().allow());
      expect(result.current.voice.status).toBe('listening');

      act(() => result.current.voice.turnOff());
      expect(result.current.voice.status).toBe('off');
      expect(microphone.last().stop).toHaveBeenCalledTimes(1);
    });

    it('lets the microphone go at the end of the exercise', async () => {
      const { result, microphone } = await listening();
      act(() => result.current.skip());
      expect(microphone.last().stop).toHaveBeenCalledTimes(1);
    });

    it('is not offered without a microphone, nor where listening silences the app', () => {
      expect(setup().result.current.voice.available).toBe(false);
      const silencing = { ...fakeMicrophone().source, silencesPlayback: true };
      expect(setup('scales', undefined, silencing).result.current.voice.available).toBe(false);
    });

    it('is offered only in a session with something to measure', () => {
      const { source } = fakeMicrophone();
      expect(setup('breathing', undefined, source).result.current.voice.available).toBe(false);
      expect(setup('before-event', undefined, source).result.current.voice.available).toBe(true);
    });

    it('goes on without the microphone when it is refused, and says why', async () => {
      const microphone = fakeMicrophone();
      const { result, play } = setup('scales', undefined, microphone.source);
      act(() => result.current.voice.turnOn());
      await act(async () => microphone.last().refuse('denied'));
      expect(result.current.voice).toMatchObject({ status: 'failed', failure: 'denied' });

      act(() => result.current.toggle());

      const sing = play.mock.lastCall?.[0].slice(-10, -1);
      expect(sing?.every((tone) => tone.notes.length === 1)).toBe(true);
    });

    it('goes silent for the person to sing, and tells how each note was', async () => {
      const { result, play, microphone } = await listening();
      act(() => result.current.toggle());
      expect(play.mock.lastCall?.[0].slice(-10).every((tone) => tone.notes.length === 0)).toBe(
        true,
      );
      seconds(SING_START);

      // As duas notas mais agudas saem 70 cents abaixo.
      const flat = (midi: number) => (midi >= 60 ? midi - 0.7 : midi);
      sing(
        microphone,
        (second) => {
          const midi = SCALE[Math.floor(second / NOTE)];
          return midi === undefined ? null : vibratoAt(flat(midi), 20)(second);
        },
        6,
      );

      expect(result.current.voice.last).toEqual({
        kind: 'notes',
        inPlace: 6,
        heard: 9,
        tendency: 'below',
        octave: null,
        partial: false,
      });
      expect(result.current.voice.totals).toEqual({ inPlace: 6, heard: 9 });
    });

    it('shows on the spot where the voice is, only while the person sings', async () => {
      const { result, microphone } = await listening('straight-tone');
      act(() => result.current.toggle());
      sing(microphone, () => 55, 1);
      expect(result.current.voice.place).toBeNull();
      // 1,2 s de acorde e 3,6 s de nota para ouvir; depois, o acorde de novo.
      seconds(5);

      sing(microphone, () => 55.8, 1);
      expect(result.current.voice.place).toBe('above');
      sing(microphone, () => 55, 1);
      expect(result.current.voice.place).toBe('in');
    });

    it('does not show the result of the last key while the next one is sung', async () => {
      const { result, microphone } = await listening('find-note');
      act(() => result.current.toggle());
      // Cada tom dura 9 s; a vez de cantar vai de 4,8 a 7,2 s.
      seconds(4.8);
      sing(microphone, () => 55, 3);
      expect(result.current.voice.last).toMatchObject({ inPlace: 1 });
      seconds(5);
      const tenth = () => sing(microphone, () => 59, 0.1);
      while (result.current.step?.cue?.part !== 'sing') tenth();
      const shown = new Set<unknown>();
      // A vez de cantar, a cauda e a folga até o resultado sair.
      for (let count = 0; count < 30; count += 1) {
        tenth();
        shown.add(result.current.voice.last);
      }

      const [during, after, ...others] = [...shown];
      expect(during).toBeNull();
      expect(after).toMatchObject({ inPlace: 0, tendency: 'far-above' });
      expect(others).toEqual([]);
    });

    it('hears every note of a melisma', async () => {
      const { result, microphone } = await listening('melisma');
      act(() => result.current.toggle());
      const melody = [62, 60, 59, 60, 59, 57, 59, 57, 55];
      // 1,2 + 3,6 + 1,2 s até a vez de cantar; oito notas de 0,3 s e uma de 1,2 s.
      seconds(6);
      sing(microphone, (second) => melody[Math.min(8, Math.floor(second / 0.3))] ?? null, 4.2);

      expect(result.current.voice.last).toMatchObject({ inPlace: 9, heard: 9, partial: false });
    });

    it('measures the vibrato of a held note', async () => {
      const { result, microphone } = await listening('free-vibrato');
      act(() => result.current.toggle());
      // 1,2 + 4,8 + 1,2 s até a vez de cantar.
      seconds(7.2);
      sing(microphone, vibratoAt(55, 60, 5.5), 5.4);

      const last = result.current.voice.last;
      expect(last).toMatchObject({ kind: 'vibrato', pace: 'usual' });
      expect(last?.kind === 'vibrato' && Math.abs(last.rate - 5.5)).toBeLessThan(0.3);
    });

    it('does not judge a key the person paused in the middle of', async () => {
      const { result, microphone } = await listening();
      act(() => result.current.toggle());
      seconds(SING_START + 1);
      act(() => result.current.toggle());
      act(() => result.current.toggle());
      sing(microphone, () => null, 5.5);

      expect(result.current.voice.last).toBeNull();
    });
  });
});
