import type { PcmBlock } from '@missa/chords';
import type { MicrophoneStart } from '@missa/app-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserMicrophone } from './browser-microphone';

/** Um nó de áudio simulado: guarda para onde foi ligado. */
class FakeNode {
  readonly targets: FakeNode[] = [];
  readonly connect = vi.fn((target: FakeNode) => {
    this.targets.push(target);
    return target;
  });
  readonly disconnect = vi.fn();
}

class FakeGain extends FakeNode {
  readonly gain = { value: 1 };
}

class FakeSource extends FakeNode {
  constructor(readonly stream: FakeStream) {
    super();
  }
}

class FakeTrack {
  readonly stop = vi.fn();
}

class FakeStream {
  readonly tracks = [new FakeTrack()];
  getTracks() {
    return this.tracks;
  }
}

/** Web Audio simulado: um contexto por captura, com o que o teste precisa conferir. */
function fakeWebAudio() {
  const contexts: FakeAudioContext[] = [];
  const workletNodes: FakeWorkletNode[] = [];
  let resume: () => Promise<void> = () => Promise.resolve();
  let addModule: (url: string) => Promise<void> = () => Promise.resolve();

  class FakeAudioContext {
    readonly sampleRate = 44_100;
    readonly destination = new FakeNode();
    readonly sources: FakeSource[] = [];
    readonly gains: FakeGain[] = [];
    readonly audioWorklet = { addModule: vi.fn((url: string) => addModule(url)) };
    readonly resume = vi.fn(() => resume());
    readonly close = vi.fn(() => Promise.resolve());
    constructor() {
      contexts.push(this);
    }
    createMediaStreamSource(stream: FakeStream) {
      const source = new FakeSource(stream);
      this.sources.push(source);
      return source;
    }
    createGain() {
      const gain = new FakeGain();
      this.gains.push(gain);
      return gain;
    }
  }

  class FakeWorkletNode extends FakeNode {
    readonly port: { onmessage: ((event: { data: unknown }) => void) | null } = {
      onmessage: null,
    };
    constructor(
      readonly context: FakeAudioContext,
      readonly name: string,
      readonly options: AudioWorkletNodeOptions,
    ) {
      super();
      workletNodes.push(this);
    }
    /** O processador entrega um bloco à página. */
    post(data: unknown) {
      this.port.onmessage?.({ data });
    }
  }

  const stream = new FakeStream();
  const getUserMedia = vi.fn((_constraints: MediaStreamConstraints) => Promise.resolve(stream));
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal('AudioWorkletNode', FakeWorkletNode);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

  return {
    getUserMedia,
    stream,
    contexts,
    workletNodes,
    context: () => contexts.at(-1) ?? expect.fail('no AudioContext was opened'),
    workletNode: () => workletNodes.at(-1) ?? expect.fail('no worklet node was created'),
    /** O navegador recusa o microfone com este erro. */
    refuseWith: (name: string) =>
      getUserMedia.mockImplementation(() =>
        Promise.reject(new DOMException('refused by the test', name)),
      ),
    /** O contexto só começa depois de um toque: `resume` fica pendente ou é recusado. */
    holdResume: (outcome: 'pending' | 'rejected') => {
      resume = () =>
        outcome === 'pending' ? new Promise(() => undefined) : Promise.reject(new Error('no'));
    },
    failModule: () => {
      addModule = () => Promise.reject(new Error('module unavailable'));
    },
  };
}

async function started(onBlock: (block: PcmBlock) => void = () => undefined) {
  const result: MicrophoneStart = await browserMicrophone.start(onBlock);
  if (!result.ok) throw new Error(`the microphone did not start: ${result.failure}`);
  return result;
}

let audio: ReturnType<typeof fakeWebAudio>;

beforeEach(() => {
  audio = fakeWebAudio();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('browserMicrophone starting', () => {
  it('asks for a mono microphone with the voice processing of the browser turned off', async () => {
    await started();

    expect(audio.getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
      video: false,
    });
  });

  it('loads the capture processor from the app itself', async () => {
    await started();

    expect(audio.context().audioWorklet.addModule).toHaveBeenCalledWith('/tuner-worklet.js');
    expect(audio.workletNode().name).toBe('tuner-capture');
    expect(audio.workletNode().options).toMatchObject({
      numberOfInputs: 1,
      channelCount: 1,
      channelCountMode: 'explicit',
    });
  });

  it('feeds the microphone into the processor and never into the speakers', async () => {
    await started();
    const context = audio.context();
    const [source] = context.sources;
    const node = audio.workletNode();

    expect(source?.stream).toBe(audio.stream);
    expect(source?.targets).toEqual([node]);
    // Só um ganho zero chega ao destino: alguns motores só processam o que chega a ele.
    const [mute] = context.gains;
    expect(node.targets).toEqual([mute]);
    expect(mute?.gain.value).toBe(0);
    expect(mute?.targets).toEqual([context.destination]);
  });

  it('delivers each block of the processor with the sample rate of the context', async () => {
    const blocks: PcmBlock[] = [];
    await started((block) => blocks.push(block));
    const samples = new Float32Array([0.1, -0.2, 0.3]);

    audio.workletNode().post(samples);

    expect(blocks).toEqual([{ samples, sampleRate: 44_100 }]);
  });

  it('ignores a message of the processor that is not a block of samples', async () => {
    const onBlock = vi.fn();
    await started(onBlock);

    audio.workletNode().post('not samples');

    expect(onBlock).not.toHaveBeenCalled();
  });

  it('opens the audio context before asking for the microphone, still inside the tap', async () => {
    let contextsWhenAsked = -1;
    audio.getUserMedia.mockImplementation(() => {
      contextsWhenAsked = audio.contexts.length;
      return Promise.resolve(audio.stream);
    });

    await started();

    expect(contextsWhenAsked).toBe(1);
  });
});

describe('browserMicrophone stopping', () => {
  it('stops every track, which turns off the microphone indicator, and closes the context', async () => {
    const capture = await started();

    capture.stop();

    expect(audio.stream.tracks.every((track) => track.stop.mock.calls.length === 1)).toBe(true);
    expect(audio.context().close).toHaveBeenCalledTimes(1);
    expect(audio.context().sources[0]?.disconnect).toHaveBeenCalled();
    expect(audio.workletNode().disconnect).toHaveBeenCalled();
  });

  it('ignores blocks that arrive after stopping', async () => {
    const onBlock = vi.fn();
    const capture = await started(onBlock);
    const node = audio.workletNode();

    capture.stop();
    node.post(new Float32Array(8));

    expect(onBlock).not.toHaveBeenCalled();
  });

  it('stops only once when asked twice', async () => {
    const capture = await started();

    capture.stop();
    capture.stop();

    expect(audio.stream.tracks[0]?.stop).toHaveBeenCalledTimes(1);
    expect(audio.context().close).toHaveBeenCalledTimes(1);
  });
});

describe('browserMicrophone refusals', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'no-microphone'],
    ['NotReadableError', 'busy'],
    ['AbortError', 'busy'],
    ['SecurityError', 'unsupported'],
    // O Chromium sem interface de permissão (headless) recusa assim.
    ['NotSupportedError', 'unsupported'],
  ] as const)('turns %s into %s and closes the context', async (name, failure) => {
    audio.refuseWith(name);

    const result = await browserMicrophone.start(() => undefined);

    expect(result).toEqual({ ok: false, failure });
    expect(audio.context().close).toHaveBeenCalled();
  });

  it('rejects an unexpected error of the browser, after closing the context', async () => {
    audio.refuseWith('UnknownError');

    await expect(browserMicrophone.start(() => undefined)).rejects.toThrow('refused by the test');
    expect(audio.context().close).toHaveBeenCalled();
  });

  it('is unsupported without the media devices, and asks nothing', async () => {
    vi.stubGlobal('navigator', {});

    const result = await browserMicrophone.start(() => undefined);

    expect(result).toEqual({ ok: false, failure: 'unsupported' });
    expect(audio.contexts).toHaveLength(0);
  });

  it('is unsupported outside a secure context (HTTPS), and asks nothing', async () => {
    vi.stubGlobal('isSecureContext', false);

    const result = await browserMicrophone.start(() => undefined);

    expect(result).toEqual({ ok: false, failure: 'unsupported' });
    expect(audio.getUserMedia).not.toHaveBeenCalled();
  });

  it.each(['AudioContext', 'AudioWorkletNode'])(
    'is unsupported without %s, and asks nothing',
    async (missing) => {
      vi.stubGlobal(missing, undefined);

      const result = await browserMicrophone.start(() => undefined);

      expect(result).toEqual({ ok: false, failure: 'unsupported' });
      expect(audio.getUserMedia).not.toHaveBeenCalled();
    },
  );
});

describe('browserMicrophone when the browser waits for a tap', () => {
  it('needs a gesture when the context does not start in time, and releases the microphone', async () => {
    vi.useFakeTimers();
    audio.holdResume('pending');

    const pending = browserMicrophone.start(() => undefined);
    await vi.advanceTimersByTimeAsync(1999);
    let settled = false;
    void pending.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(await pending).toEqual({ ok: false, failure: 'needs-gesture' });
    expect(audio.stream.tracks[0]?.stop).toHaveBeenCalledTimes(1);
    expect(audio.context().close).toHaveBeenCalledTimes(1);
    expect(audio.workletNodes).toHaveLength(0);
  });

  it('needs a gesture when the browser refuses to start the context', async () => {
    audio.holdResume('rejected');

    const result = await browserMicrophone.start(() => undefined);

    expect(result).toEqual({ ok: false, failure: 'needs-gesture' });
    expect(audio.stream.tracks[0]?.stop).toHaveBeenCalledTimes(1);
  });
});

describe('browserMicrophone when the processor does not load', () => {
  it('releases the microphone and the context, and rejects', async () => {
    audio.failModule();

    await expect(browserMicrophone.start(() => undefined)).rejects.toThrow('module unavailable');
    expect(audio.stream.tracks[0]?.stop).toHaveBeenCalledTimes(1);
    expect(audio.context().close).toHaveBeenCalledTimes(1);
  });
});

describe('browserMicrophone privacy (BR26)', () => {
  it('never records nor logs the sound', async () => {
    const recorder = vi.fn();
    vi.stubGlobal('MediaRecorder', recorder);
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => undefined),
    );

    const capture = await started();
    audio.workletNode().post(new Float32Array(1024));
    capture.stop();

    expect(recorder).not.toHaveBeenCalled();
    logs.forEach((log) => expect(log).not.toHaveBeenCalled());
  });
});
