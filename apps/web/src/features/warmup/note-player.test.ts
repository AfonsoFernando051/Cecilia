import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserNotePlayer } from './note-player';

/** O pedaço do Web Audio que o tocador usa. */
function fakeAudio() {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const copied: Float32Array[] = [];
  const resume = vi.fn(() => Promise.resolve());
  const created = vi.fn();
  class FakeAudioContext {
    readonly sampleRate = 8000;
    readonly destination = {};
    readonly resume = resume;
    constructor() {
      created();
    }
    createBuffer() {
      return { copyToChannel: (samples: Float32Array) => copied.push(samples) };
    }
    createBufferSource() {
      const source = { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext);
  return { sources, copied, resume, created };
}

describe('createBrowserNotePlayer', () => {
  let audio: ReturnType<typeof fakeAudio>;
  beforeEach(() => {
    audio = fakeAudio();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('plays the sounds as one sample, for their whole length', () => {
    createBrowserNotePlayer().play([
      { notes: [60, 64, 67], seconds: 0.5 },
      { notes: [], seconds: 0.25 },
    ]);

    expect(audio.copied[0]).toHaveLength(6000);
    expect(audio.sources[0]?.start).toHaveBeenCalledTimes(1);
  });

  it('keeps one audio context, so sounds after the first need no new tap', () => {
    const player = createBrowserNotePlayer();
    player.play([{ notes: [60], seconds: 0.1 }]);
    player.play([{ notes: [62], seconds: 0.1 }]);

    expect(audio.created).toHaveBeenCalledTimes(1);
    expect(audio.resume).toHaveBeenCalledTimes(2);
  });

  it('stops at once when asked', () => {
    const stop = createBrowserNotePlayer().play([{ notes: [60], seconds: 2 }]);

    stop();

    expect(audio.sources[0]?.stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the exercise usable when the browser refuses to open an audio device', () => {
    audio.created.mockImplementationOnce(() => {
      throw new DOMException('Audio unavailable', 'NotSupportedError');
    });
    const player = createBrowserNotePlayer();
    const tones = [{ notes: [60], seconds: 1 }];

    const stop = player.play(tones);
    expect(() => stop()).not.toThrow();
    expect(audio.sources).toHaveLength(0);

    player.play(tones);
    expect(audio.sources[0]?.start).toHaveBeenCalledTimes(1);
  });

  it('plays nothing without sounds, or in a browser without audio', () => {
    createBrowserNotePlayer().play([]);
    vi.stubGlobal('AudioContext', undefined);
    const stop = createBrowserNotePlayer().play([{ notes: [60], seconds: 1 }]);

    expect(() => stop()).not.toThrow();
    expect(audio.sources).toHaveLength(0);
  });
});
