import type { PcmBlock } from '@missa/chords';
import { vi } from 'vitest';
import type {
  AppVisibility,
  MicrophoneFailure,
  MicrophoneSource,
  MicrophoneStart,
} from '../platform/services';

interface Capture {
  readonly deliver: (block: PcmBlock) => void;
  readonly stop: ReturnType<typeof vi.fn>;
  readonly allow: () => void;
  readonly refuse: (failure: MicrophoneFailure) => void;
  /** A captura nem começa: a promessa é rejeitada. */
  readonly fail: () => void;
}

/**
 * Microfone de mentira: cada `start` fica pendente até o teste permitir ou recusar, e os blocos
 * são entregues pelo teste. Guarda as capturas para conferir parada e blocos tardios.
 */
export function fakeMicrophone({
  withSettings = true,
  willAsk,
}: { withSettings?: boolean; willAsk?: MicrophoneSource['willAsk'] } = {}) {
  const captures: Capture[] = [];
  const start = vi.fn(
    (onBlock: (block: PcmBlock) => void) =>
      new Promise<MicrophoneStart>((resolve, reject) => {
        const stop = vi.fn();
        captures.push({
          deliver: onBlock,
          stop,
          allow: () => resolve({ ok: true, stop }),
          refuse: (failure) => resolve({ ok: false, failure }),
          fail: () => reject(new Error('no audio')),
        });
      }),
  );
  const openSettings = vi.fn(() => Promise.resolve());
  const source: MicrophoneSource = {
    start,
    ...(withSettings && { openSettings }),
    ...(willAsk && { willAsk }),
  };
  const last = (): Capture => {
    const capture = captures.at(-1);
    if (!capture) throw new Error('the microphone was not asked');
    return capture;
  };
  return { source, start, openSettings, captures, last };
}

/** Visibilidade controlada pelo teste, como a aba ou o app indo para segundo plano. */
export function fakeVisibility(initiallyVisible = true) {
  const listeners = new Set<() => void>();
  let visible = initiallyVisible;
  const port: AppVisibility = {
    isVisible: () => visible,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const set = (next: boolean) => {
    visible = next;
    listeners.forEach((listener) => listener());
  };
  return { port, hide: () => set(false), show: () => set(true) };
}

/** Senoide mono em blocos, como o microfone entrega. */
export function sineBlocks({
  frequency,
  sampleRate = 48_000,
  seconds,
  blockSize = 1024,
}: {
  frequency: number;
  sampleRate?: number;
  seconds: number;
  blockSize?: number;
}): PcmBlock[] {
  const total = Math.round(sampleRate * seconds);
  const blocks: PcmBlock[] = [];
  for (let start = 0; start < total; start += blockSize) {
    const samples = Float32Array.from(
      { length: Math.min(blockSize, total - start) },
      (_value, index) => 0.5 * Math.sin((2 * Math.PI * frequency * (start + index)) / sampleRate),
    );
    blocks.push({ samples, sampleRate });
  }
  return blocks;
}
