import type {
  AppVisibility,
  MicrophoneFailure,
  MicrophoneSource,
  MicrophoneStart,
} from '@missa/app-core';
import type { PcmBlock } from '@missa/chords';
import { act } from '@testing-library/react-native';

interface Capture {
  readonly onBlock: (block: PcmBlock) => void;
  readonly stop: jest.Mock<undefined, []>;
  readonly answer: (result: MicrophoneStart) => void;
}

const SAMPLE_RATE = 48_000;
/** Blocos de 100 ms, como o `AudioStream` do SDK 58 entrega. */
const BLOCK_SIZE = 4800;

/** Senoide mono em blocos a 48 kHz. */
function sineBlocks(frequency: number, seconds: number): PcmBlock[] {
  const total = Math.round(SAMPLE_RATE * seconds);
  const blocks: PcmBlock[] = [];
  for (let start = 0; start < total; start += BLOCK_SIZE) {
    const samples = Float32Array.from(
      { length: Math.min(BLOCK_SIZE, total - start) },
      (_value, index) => 0.5 * Math.sin((2 * Math.PI * frequency * (start + index)) / SAMPLE_RATE),
    );
    blocks.push({ samples, sampleRate: SAMPLE_RATE });
  }
  return blocks;
}

/**
 * Microfone de mentira para as telas: cada pedido espera o teste permitir ou recusar, e o
 * teste toca uma nota pura no lugar do instrumento.
 */
export function fakeMicrophone({ asksFirst = false }: { asksFirst?: boolean } = {}) {
  const captures: Capture[] = [];
  const start = jest.fn(
    (onBlock: (block: PcmBlock) => void) =>
      new Promise<MicrophoneStart>((answer) =>
        captures.push({ onBlock, stop: jest.fn<undefined, []>(), answer }),
      ),
  );
  const openSettings = jest.fn(async () => undefined);
  const source: MicrophoneSource = { start, openSettings, willAsk: async () => asksFirst };
  const last = (): Capture => {
    const capture = captures.at(-1);
    if (!capture) throw new Error('the microphone was not asked');
    return capture;
  };

  return {
    source,
    start,
    openSettings,
    allow: () =>
      act(async () => {
        const capture = last();
        capture.answer({ ok: true, stop: capture.stop });
      }),
    refuse: (failure: MicrophoneFailure) => act(async () => last().answer({ ok: false, failure })),
    /** Toca uma nota pura no microfone aberto. */
    play: (frequency: number, seconds = 0.6) =>
      act(async () => {
        const { onBlock } = last();
        sineBlocks(frequency, seconds).forEach(onBlock);
      }),
    stop: () => last().stop,
  };
}

/** O app sempre em primeiro plano. */
export const visibleApp: AppVisibility = {
  isVisible: () => true,
  subscribe: () => () => undefined,
};
