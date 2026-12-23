/**
 * `expo-audio` nos testes: a permissão do microfone e o `AudioStream` do aparelho, em memória.
 * Mude `audioDevice` antes de abrir o microfone; `resetAudioDevice` roda depois de cada teste.
 */
import { PermissionStatus, type PermissionResponse } from 'expo';
import type { AudioStreamBuffer } from 'expo-audio';

export { PermissionStatus };

const permissionOf = (status: PermissionStatus, canAskAgain: boolean): PermissionResponse => ({
  status,
  granted: status === PermissionStatus.GRANTED,
  canAskAgain,
  expires: 'never',
});

/** Como o sistema descreve a permissão do microfone. */
export const PERMISSIONS = {
  granted: permissionOf(PermissionStatus.GRANTED, true),
  unanswered: permissionOf(PermissionStatus.UNDETERMINED, true),
  denied: permissionOf(PermissionStatus.DENIED, true),
  /** O sistema não pergunta mais. */
  blocked: permissionOf(PermissionStatus.DENIED, false),
};

/** Erro de módulo nativo do Expo, com o código que o JS recebe. */
export function nativeError(code: string): Error {
  return Object.assign(new Error(`native failure ${code}`), { code });
}

interface StreamOptions {
  readonly sampleRate: number;
  readonly channels: number;
  readonly encoding: string;
}

class FakeAudioStream {
  private readonly listeners = new Set<(buffer: AudioStreamBuffer) => void>();
  readonly start = jest.fn(async () => {
    if (audioDevice.startError) throw audioDevice.startError;
  });
  readonly stop = jest.fn(() => {
    if (audioDevice.stopError) throw audioDevice.stopError;
  });
  readonly release = jest.fn();
  readonly startFileRecordingAsync = jest.fn(async () => ({ uri: 'file:///gravacao.wav' }));

  constructor(readonly options: StreamOptions) {
    audioDevice.streams.push(this);
  }

  addListener(event: string, listener: (buffer: AudioStreamBuffer) => void) {
    if (event !== 'audioStreamBuffer') throw new Error(`unexpected event ${event}`);
    this.listeners.add(listener);
    return { remove: () => this.listeners.delete(listener) };
  }

  get listenerCount() {
    return this.listeners.size;
  }

  /** O aparelho entrega um bloco PCM, como o evento nativo, mesmo depois de a captura parar. */
  deliver(samples: readonly number[], sampleRate = 48_000) {
    const data = Float32Array.from(samples).buffer;
    this.listeners.forEach((listener) => listener({ data, sampleRate, channels: 1, timestamp: 0 }));
  }
}

export type { FakeAudioStream };

interface AudioDevice {
  permission: PermissionResponse;
  /** O que a pessoa responde ao diálogo do sistema. */
  answer: PermissionResponse;
  /** O que o pedido devolve, se não for a resposta: o iOS do SDK 58 diz "negado" logo após permitir. */
  reportedAnswer: PermissionResponse | null;
  startError: Error | null;
  stopError: Error | null;
  readonly streams: FakeAudioStream[];
}

export const audioDevice: AudioDevice = {
  permission: PERMISSIONS.granted,
  answer: PERMISSIONS.granted,
  reportedAnswer: null,
  startError: null,
  stopError: null,
  streams: [],
};

export const getRecordingPermissionsAsync = jest.fn(async () => audioDevice.permission);

export const requestRecordingPermissionsAsync = jest.fn(async () => {
  audioDevice.permission = audioDevice.answer;
  return audioDevice.reportedAnswer ?? audioDevice.answer;
});

export const AudioModule = { AudioStream: FakeAudioStream };

export function resetAudioDevice() {
  Object.assign(audioDevice, {
    permission: PERMISSIONS.granted,
    answer: PERMISSIONS.granted,
    reportedAnswer: null,
    startError: null,
    stopError: null,
  });
  audioDevice.streams.length = 0;
  getRecordingPermissionsAsync.mockClear();
  requestRecordingPermissionsAsync.mockClear();
}
