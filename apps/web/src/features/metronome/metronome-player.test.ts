import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserMetronomePlayer } from './metronome-player';

/** O pedaço do Web Audio que o metrônomo usa, com um relógio que o teste anda. */
function fakeAudio(outputLatency?: number) {
  const clock = { now: 5 };
  const sources: {
    loop: boolean;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }[] = [];
  const lengths: number[] = [];
  const created = vi.fn();
  class FakeAudioContext {
    readonly sampleRate = 8000;
    readonly destination = {};
    readonly outputLatency = outputLatency;
    readonly resume = () => Promise.resolve();
    constructor() {
      created();
    }
    get currentTime() {
      return clock.now;
    }
    createBuffer(_channels: number, length: number) {
      lengths.push(length);
      return { copyToChannel: () => undefined };
    }
    createBufferSource() {
      const source = { buffer: null, loop: false, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext);
  return { clock, sources, lengths, created };
}

describe('createBrowserMetronomePlayer', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loops one bar in the audio device, so no timer keeps the time', () => {
    const { sources, lengths } = fakeAudio();
    createBrowserMetronomePlayer().start({ bpm: 120, beats: 4 });

    expect(lengths).toEqual([16_000]);
    expect(sources[0]?.loop).toBe(true);
    expect(sources[0]?.start).toHaveBeenCalledTimes(1);
  });

  it('tells the position by the clock of the sound, less what it takes to be heard', () => {
    const { clock, sources } = fakeAudio(0.1);
    const sound = createBrowserMetronomePlayer().start({ bpm: 60, beats: 4 });
    const startsAt = sources[0]?.start.mock.calls[0]?.[0] as number;

    clock.now = startsAt + 2.1;
    expect(sound.position()).toBeCloseTo(2);
  });

  it('stops at once, and keeps one audio context for the next start', () => {
    const { sources, created } = fakeAudio();
    const player = createBrowserMetronomePlayer();
    player.start({ bpm: 60, beats: 4 }).stop();
    player.start({ bpm: 60, beats: 4 });

    expect(sources[0]?.stop).toHaveBeenCalledTimes(1);
    expect(created).toHaveBeenCalledTimes(1);
  });

  it('keeps the beat on the screen where the browser has no sound', () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.useFakeTimers();
    const sound = createBrowserMetronomePlayer().start({ bpm: 60, beats: 4 });
    vi.advanceTimersByTime(1500);

    expect(sound.position()).toBeCloseTo(1.5);
    expect(() => sound.stop()).not.toThrow();
    vi.useRealTimers();
  });
});
