import type { MicrophoneStart } from '@missa/app-core';
import type { PcmBlock } from '@missa/chords';
import { Linking, Platform } from 'react-native';
import {
  audioDevice,
  type FakeAudioStream,
  getRecordingPermissionsAsync,
  nativeError,
  PERMISSIONS,
  requestRecordingPermissionsAsync,
} from '../test/expo-audio-mock';
import { createExpoMicrophone } from './expo-microphone';

const noDialogs = <T>(ask: () => Promise<T>) => ask();

function open(whileSystemAsks = noDialogs) {
  const microphone = createExpoMicrophone({ whileSystemAsks });
  const blocks: PcmBlock[] = [];
  return {
    microphone,
    blocks,
    start: () => microphone.start((block) => blocks.push(block)),
  };
}

function streamAt(index: number): FakeAudioStream {
  const stream = audioDevice.streams[index];
  if (!stream) throw new Error(`no stream ${index}`);
  return stream;
}

function listening(result: MicrophoneStart): () => void {
  if (!result.ok) throw new Error(`the microphone did not open: ${result.failure}`);
  return result.stop;
}

afterEach(() => {
  // BR26: o som nunca vai para um arquivo, em nenhum caminho.
  for (const stream of audioDevice.streams) {
    expect(stream.startFileRecordingAsync).not.toHaveBeenCalled();
  }
});

describe('createExpoMicrophone, when it opens', () => {
  it('listens at 48 kHz, mono and float32, without asking again when it is allowed', async () => {
    const { start } = open();

    const result = await start();

    expect(result.ok).toBe(true);
    expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(audioDevice.streams.map((stream) => stream.options)).toEqual([
      { sampleRate: 48_000, channels: 1, encoding: 'float32' },
    ]);
    expect(streamAt(0).start).toHaveBeenCalledTimes(1);
  });

  it('hands each PCM block to the tuner, with the rate the device delivered', async () => {
    const { start, blocks } = open();
    await start();

    streamAt(0).deliver([0.5, -0.25], 44_100);

    expect(blocks).toEqual([{ samples: Float32Array.from([0.5, -0.25]), sampleRate: 44_100 }]);
  });

  it('asks the person the first time, inside the system dialog', async () => {
    audioDevice.permission = PERMISSIONS.unanswered;
    const asked: string[] = [];
    const { start } = open(async (ask) => {
      asked.push('dialog open');
      const answer = await ask();
      asked.push('dialog closed');
      return answer;
    });

    const result = await start();

    expect(result.ok).toBe(true);
    expect(requestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(asked).toEqual(['dialog open', 'dialog closed']);
  });

  it('reads the permission again when iOS says no right after the person allowed (SDK 58)', async () => {
    audioDevice.permission = PERMISSIONS.unanswered;
    audioDevice.reportedAnswer = PERMISSIONS.denied;
    const { start } = open();

    const result = await start();

    expect(result.ok).toBe(true);
    expect(getRecordingPermissionsAsync).toHaveBeenCalledTimes(2);
    expect(streamAt(0).start).toHaveBeenCalled();
  });

  it('captures without ever recording a file (BR26)', async () => {
    const { start } = open();
    const stop = listening(await start());

    streamAt(0).deliver([0.1]);
    stop();

    expect(streamAt(0).startFileRecordingAsync).not.toHaveBeenCalled();
  });
});

describe('createExpoMicrophone, before it opens', () => {
  it.each([
    ['unanswered', true],
    ['granted', false],
    ['blocked', false],
  ] as const)(
    'tells whether the system will ask when it is %s, without asking',
    async (state, asks) => {
      audioDevice.permission = PERMISSIONS[state];
      const { microphone } = open();

      expect(await microphone.willAsk?.()).toBe(asks);
      expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled();
      expect(audioDevice.streams).toEqual([]);
    },
  );
});

describe('createExpoMicrophone, when it is not allowed', () => {
  it('says the person refused, so the tuner can ask again, and opens nothing', async () => {
    audioDevice.permission = PERMISSIONS.unanswered;
    audioDevice.answer = PERMISSIONS.denied;
    const { start } = open();

    await expect(start()).resolves.toEqual({ ok: false, failure: 'denied' });
    expect(audioDevice.streams).toEqual([]);
  });

  it('says it is blocked when the system no longer asks, without a dialog', async () => {
    audioDevice.permission = PERMISSIONS.blocked;
    const { start } = open();

    await expect(start()).resolves.toEqual({ ok: false, failure: 'blocked' });
    expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(audioDevice.streams).toEqual([]);
  });

  it('says it is blocked when the person refuses for good in the dialog', async () => {
    audioDevice.permission = PERMISSIONS.unanswered;
    audioDevice.answer = PERMISSIONS.blocked;
    const { start } = open();

    await expect(start()).resolves.toEqual({ ok: false, failure: 'blocked' });
  });

  it('trusts the permission read after the dialog over what the dialog reported', async () => {
    audioDevice.permission = PERMISSIONS.unanswered;
    audioDevice.answer = PERMISSIONS.blocked;
    audioDevice.reportedAnswer = PERMISSIONS.denied;
    const { start } = open();

    await expect(start()).resolves.toEqual({ ok: false, failure: 'blocked' });
  });

  it('opens the settings of the device, where a blocked microphone is freed', async () => {
    const { microphone } = open();

    await microphone.openSettings?.();

    expect(Linking.openSettings).toHaveBeenCalledTimes(1);
  });
});

describe('createExpoMicrophone, when it stops', () => {
  it('stops and releases the stream, and drops the blocks that still arrive', async () => {
    const { start, blocks } = open();
    const stop = listening(await start());

    stop();
    streamAt(0).deliver([0.5]);
    stop();

    expect(blocks).toEqual([]);
    expect(streamAt(0).listenerCount).toBe(0);
    expect(streamAt(0).stop).toHaveBeenCalledTimes(1);
    expect(streamAt(0).release).toHaveBeenCalledTimes(1);
  });

  it('releases the stream even when stopping it fails (SDK 58 on Android)', async () => {
    const { start } = open();
    const stop = listening(await start());
    audioDevice.stopError = nativeError('ERR_UNEXPECTED');

    expect(stop).not.toThrow();
    expect(streamAt(0).release).toHaveBeenCalledTimes(1);
  });

  it('never hands a block of an ended capture to the next one (SDK 58 on Android)', async () => {
    const first = open();
    listening(await first.start())();
    const second = open();
    await second.start();

    streamAt(0).deliver([0.5]);
    streamAt(1).deliver([0.25]);

    expect(audioDevice.streams).toHaveLength(2);
    expect(first.blocks).toEqual([]);
    expect(second.blocks).toEqual([{ samples: Float32Array.from([0.25]), sampleRate: 48_000 }]);
  });
});

describe('createExpoMicrophone, when the stream does not start', () => {
  it('releases the stream and starts a new one the next time (SDK 58 on iOS)', async () => {
    audioDevice.startError = nativeError('ERR_AUDIO_STREAM_INITIALIZATION');
    const { start } = open();

    await expect(start()).resolves.toEqual({ ok: false, failure: 'busy' });
    expect(streamAt(0).stop).toHaveBeenCalledTimes(1);
    expect(streamAt(0).release).toHaveBeenCalledTimes(1);
    audioDevice.startError = null;
    const retried = await start();

    expect(retried.ok).toBe(true);
    expect(streamAt(1).start).toHaveBeenCalledTimes(1);
  });

  it.each([
    // O sistema retirou a permissão entre a leitura e o início.
    ['ERR_AUDIO_PERMISSIONS', 'denied'],
    // Android: o AudioRecord não inicia, porque outro app ou o sistema está com o microfone.
    ['ERR_AUDIO_STREAM_INITIALIZATION', 'busy'],
    // iOS: a sessão de áudio ou o motor não começam, como durante uma ligação.
    ['ERR_UNEXPECTED', 'busy'],
    // iOS: a entrada não tem formato que se converta, o que acontece sem microfone.
    ['ERR_AUDIO_STREAM', 'no-microphone'],
    // Android: nenhuma taxa de amostragem serve neste aparelho.
    ['ERR_AUDIO_STREAM_UNSUPPORTED_CONFIG', 'unsupported'],
    // iOS: o build saiu sem o texto da permissão.
    ['ERR_MICROPHONE_USAGE_DESCRIPTION', 'unsupported'],
  ] as const)('turns %s into %s', async (code, failure) => {
    audioDevice.startError = nativeError(code);
    const { start } = open();

    await expect(start()).resolves.toEqual({ ok: false, failure });
  });

  it('lets an unknown failure reach the tuner, after releasing the stream', async () => {
    audioDevice.startError = new Error('something else');
    const { start } = open();

    await expect(start()).rejects.toThrow('something else');
    expect(streamAt(0).release).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['ios', true],
    ['android', false],
  ] as const)('knows whether listening silences the app (%s)', (os, silences) => {
    const original = Platform.OS;
    Platform.OS = os;
    try {
      const { silencesPlayback } = createExpoMicrophone({ whileSystemAsks: noDialogs });
      expect(silencesPlayback).toBe(silences);
    } finally {
      Platform.OS = original;
    }
  });
});
