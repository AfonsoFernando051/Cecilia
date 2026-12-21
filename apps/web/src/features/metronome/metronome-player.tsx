'use client';

import type { MetronomePlayer, MetronomeSound } from '@missa/app-core';
import { clickBar } from '@missa/chords';
import { createContext, use, type ReactNode } from 'react';

/** Folga para o aparelho de som receber o compasso antes da primeira batida. */
const LEAD_SECONDS = 0.05;

/** Sem som no navegador, a batida continua na tela, pelo relógio da página. */
function silentSound(): MetronomeSound {
  const startedAt = performance.now();
  return { position: () => (performance.now() - startedAt) / 1000, stop: () => undefined };
}

/**
 * O metrônomo pelo Web Audio (BR55): um compasso em repetição dentro do aparelho de som, que
 * não atrasa com a página ocupada. O contexto nasce no toque da pessoa e serve aos próximos.
 */
export function createBrowserMetronomePlayer(): MetronomePlayer {
  let context: AudioContext | null = null;
  return {
    start(pulse) {
      const AudioContextClass = globalThis.AudioContext as typeof AudioContext | undefined;
      if (!AudioContextClass) return silentSound();
      try {
        context ??= new AudioContextClass();
      } catch {
        // O dispositivo pode estar indisponível. Outra tentativa poderá abrir o contexto.
        return silentSound();
      }
      const audio = context;
      audio.resume().catch(() => undefined);
      const samples = clickBar(pulse, audio.sampleRate);
      const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
      buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(audio.destination);
      const startsAt = audio.currentTime + LEAD_SECONDS;
      source.start(startsAt);
      // O que falta para o som sair da caixa: com fone sem fio, é o que mais separa tela e som.
      const latency = () => (audio.outputLatency as number | undefined) ?? 0;
      return {
        position: () => audio.currentTime - startsAt - latency(),
        stop: () => source.stop(),
      };
    },
  };
}

const MetronomePlayerContext = createContext<MetronomePlayer>(createBrowserMetronomePlayer());

export function MetronomePlayerProvider({
  player,
  children,
}: {
  player: MetronomePlayer;
  children: ReactNode;
}) {
  return <MetronomePlayerContext value={player}>{children}</MetronomePlayerContext>;
}

export const useMetronomePlayer = () => use(MetronomePlayerContext);
