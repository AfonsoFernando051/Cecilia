import type { MicrophoneFailure, MicrophoneSource, MicrophoneStart } from '@missa/app-core';
import type { PcmBlock } from '@missa/chords';
import {
  AudioModule,
  type AudioStreamBuffer,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import { Linking, Platform } from 'react-native';
import type { AppStateVisibility } from './app-state-visibility';

/** O que a análise pede à captura (ADR-033): 48 kHz, mono, `float32` de −1 a 1. */
const STREAM_OPTIONS = { sampleRate: 48_000, channels: 1, encoding: 'float32' } as const;
const BUFFER_EVENT = 'audioStreamBuffer';

type AudioStream = InstanceType<typeof AudioModule.AudioStream>;

/**
 * Os códigos que o módulo nativo do SDK 58 devolve quando o `AudioStream` não começa, lidos no
 * código do `expo-audio` 58.0.12. Qualquer outro segue para o caso de uso, que o trata como falta
 * de suporte.
 */
const START_FAILURES: Readonly<Record<string, MicrophoneFailure>> = {
  // A permissão foi retirada entre a leitura e o início.
  ERR_AUDIO_PERMISSIONS: 'denied',
  // Android: o AudioRecord não inicia, porque outro app ou o sistema está com o microfone.
  ERR_AUDIO_STREAM_INITIALIZATION: 'busy',
  // iOS: a sessão de áudio ou o motor não começam, como durante uma ligação.
  ERR_UNEXPECTED: 'busy',
  // iOS: a entrada não tem formato que se converta, o que acontece sem microfone.
  ERR_AUDIO_STREAM: 'no-microphone',
  // Android: nenhuma taxa de amostragem serve neste aparelho.
  ERR_AUDIO_STREAM_UNSUPPORTED_CONFIG: 'unsupported',
  // iOS: o build saiu sem o texto da permissão.
  ERR_MICROPHONE_USAGE_DESCRIPTION: 'unsupported',
};

interface ExpoMicrophoneDependencies {
  /** O pedido da permissão abre um diálogo do sistema sobre o app. */
  readonly whileSystemAsks: AppStateVisibility['whileSystemAsks'];
}

const refused = (failure: MicrophoneFailure): MicrophoneStart => ({ ok: false, failure });

function startFailureOf(error: unknown): MicrophoneFailure | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? START_FAILURES[error.code] : undefined;
}

/** O carimbo de tempo do bloco não é usado: no iOS do SDK 58, ele atrasa (ADR-033). */
const blockOf = (buffer: AudioStreamBuffer): PcmBlock => ({
  samples: new Float32Array(buffer.data),
  sampleRate: buffer.sampleRate,
});

/**
 * Para a captura e solta o objeto nativo. No Android do SDK 58, uma parada que falha deixa o
 * gravador preso ao objeto: soltá-lo mesmo assim é o que o libera, e a falha não tem outro remédio.
 */
function release(stream: AudioStream) {
  try {
    stream.stop();
  } catch {
    // Ver acima: a falha da parada se resolve soltando o objeto, logo abaixo.
  }
  stream.release();
}

/**
 * Microfone do aparelho para o afinador e o Treino vocal (ADR-033, ADR-048, BR26), pelo `AudioStream` do `expo-audio`. O
 * som passa em blocos PCM para a análise em memória: nada é gravado em arquivo, guardado ou
 * enviado. A permissão só é pedida quando a pessoa a aceita no afinador
 * ou liga o microfone no Treino vocal.
 */
export function createExpoMicrophone({ whileSystemAsks }: ExpoMicrophoneDependencies) {
  async function permission(): Promise<MicrophoneFailure | null> {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) return null;
    // O sistema não mostra mais o diálogo: só as configurações liberam.
    if (!current.canAskAgain) return 'blocked';
    const answer = await whileSystemAsks(requestRecordingPermissionsAsync);
    if (answer.granted) return null;
    // No iOS do SDK 58, o pedido pode dizer "negado" logo depois de a pessoa permitir.
    const reread = await getRecordingPermissionsAsync();
    if (reread.granted) return null;
    return reread.canAskAgain ? 'denied' : 'blocked';
  }

  async function willAsk(): Promise<boolean> {
    const { granted, canAskAgain } = await getRecordingPermissionsAsync();
    return !granted && canAskAgain;
  }

  async function start(onBlock: (block: PcmBlock) => void): Promise<MicrophoneStart> {
    const failure = await permission();
    if (failure) return refused(failure);

    // Um objeto e um ouvinte por captura: no Android do SDK 58, um objeto reiniciado ainda
    // entrega blocos da captura anterior, e no iOS uma falha ao iniciar podia deixá-lo preso.
    const stream = new AudioModule.AudioStream(STREAM_OPTIONS);
    const subscription = stream.addListener(BUFFER_EVENT, (buffer) => onBlock(blockOf(buffer)));
    let stopped = false;
    const close = () => {
      if (stopped) return;
      stopped = true;
      subscription.remove();
      release(stream);
    };

    try {
      await stream.start();
    } catch (error) {
      close();
      const startFailure = startFailureOf(error);
      if (startFailure) return refused(startFailure);
      throw error;
    }
    return { ok: true, stop: close };
  }

  const microphone: MicrophoneSource = {
    start,
    willAsk,
    // iOS do SDK 58: o `AudioStream` põe a sessão em `.record`, e o app não toca nada até parar.
    silencesPlayback: Platform.OS === 'ios',
    openSettings: () => Linking.openSettings(),
  };
  return microphone;
}
