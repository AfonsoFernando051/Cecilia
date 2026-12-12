import type { MicrophoneFailure, MicrophoneSource, MicrophoneStart } from '@missa/app-core';
import type { PcmBlock } from '@missa/chords';

/** Processador da captura, servido pela própria origem (ADR-033) e guardado para abrir sem rede. */
const WORKLET_URL = '/tuner-worklet.js';
const PROCESSOR_NAME = 'tuner-capture';

/**
 * O tratamento de voz do navegador abafa a nota sustentada e muda o volume: o afinador quer o
 * som como chega ao microfone, num canal só.
 */
const CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    channelCount: 1,
  },
  video: false,
};

/** Sem começar nesse tempo, o navegador espera um toque da pessoa (como o Safari). */
const START_GRACE_MS = 2000;

/** O navegador não diz se uma recusa é definitiva: na web, toda recusa é `denied`. */
const FAILURES: Readonly<Record<string, MicrophoneFailure>> = {
  NotAllowedError: 'denied',
  NotFoundError: 'no-microphone',
  NotReadableError: 'busy',
  AbortError: 'busy',
  SecurityError: 'unsupported',
  NotSupportedError: 'unsupported',
};

const refused = (failure: MicrophoneFailure): MicrophoneStart => ({ ok: false, failure });

function failureOf(error: unknown): MicrophoneFailure | undefined {
  return error instanceof DOMException ? FAILURES[error.name] : undefined;
}

/** A API só existe em contexto seguro (HTTPS ou localhost) e com AudioWorklet. */
function supported(): boolean {
  return (
    globalThis.isSecureContext === true &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof globalThis.AudioContext === 'function' &&
    typeof globalThis.AudioWorkletNode === 'function'
  );
}

function delay(milliseconds: number): Promise<false> {
  return new Promise((resolve) => setTimeout(() => resolve(false), milliseconds));
}

/** O contexto começa sozinho, ou o navegador espera um toque e ele nunca começa. */
function contextStarts(context: AudioContext): Promise<boolean> {
  const resumed = context.resume().then(
    () => true,
    () => false,
  );
  return Promise.race([resumed, delay(START_GRACE_MS)]);
}

/**
 * Liga o microfone ao processador, que junta o som em blocos e os passa à página. Devolve o
 * desligamento.
 */
function listen(
  context: AudioContext,
  stream: MediaStream,
  onBlock: (block: PcmBlock) => void,
): () => void {
  const source = context.createMediaStreamSource(stream);
  const capture = new AudioWorkletNode(context, PROCESSOR_NAME, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    channelCount: 1,
    channelCountMode: 'explicit',
    channelInterpretation: 'speakers',
  });
  // Alguns motores só processam o que chega ao destino; o ganho zero mantém o silêncio.
  const mute = context.createGain();
  mute.gain.value = 0;
  capture.port.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data instanceof Float32Array) {
      onBlock({ samples: event.data, sampleRate: context.sampleRate });
    }
  };
  source.connect(capture);
  capture.connect(mute);
  mute.connect(context.destination);
  return () => {
    capture.port.onmessage = null;
    source.disconnect();
    capture.disconnect();
    mute.disconnect();
  };
}

async function start(onBlock: (block: PcmBlock) => void): Promise<MicrophoneStart> {
  if (!supported()) return refused('unsupported');
  // Criado antes de qualquer espera, ainda dentro do toque da pessoa quando há um (`retry`).
  const context = new AudioContext();
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
  } catch (error) {
    void context.close();
    const failure = failureOf(error);
    if (failure) return refused(failure);
    throw error;
  }

  const release = () => {
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  };
  try {
    if (!(await contextStarts(context))) {
      release();
      return refused('needs-gesture');
    }
    await context.audioWorklet.addModule(WORKLET_URL);
    const disconnect = listen(context, stream, onBlock);
    let stopped = false;
    return {
      ok: true,
      stop: () => {
        if (stopped) return;
        stopped = true;
        disconnect();
        release();
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}

/**
 * Microfone do navegador para o afinador (ADR-033, BR26). O som passa da captura para a página
 * em blocos contínuos e só vive na memória da análise: nada é gravado, guardado ou enviado.
 */
export const browserMicrophone: MicrophoneSource = { start };
