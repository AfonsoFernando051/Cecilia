'use client';

import type { Pulse } from '@missa/chords';
import { beatAt, clampTempo, DEFAULT_PULSE, tempoFromTaps } from '@missa/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useClock } from '../platform/services';
import { useVisible } from '../platform/use-visible';

export interface MetronomeSound {
  /** Segundos desde a primeira batida, pelo relógio do som. */
  readonly position: () => number;
  readonly stop: () => void;
}

/**
 * Repete o compasso sem parar. O tempo é do som, não de um temporizador do JavaScript, que
 * atrasa com a tela ocupada. Cada plataforma fornece o seu.
 */
export interface MetronomePlayer {
  start(pulse: Pulse): MetronomeSound;
}

export interface MetronomeController extends Pulse {
  readonly running: boolean;
  /** A batida que soa, a partir de 0; nula em silêncio. */
  readonly beat: number | null;
  readonly toggle: () => void;
  readonly setBpm: (bpm: number) => void;
  readonly setBeats: (beats: number) => void;
  /** Um toque no ritmo; do segundo em diante, muda o andamento. */
  readonly tap: () => void;
}

/** De quanto em quanto a tela confere o som: menos que um piscar. */
const LOOK_MS = 30;
/** Espera a pessoa parar de mexer antes de recomeçar no novo andamento. */
const SETTLE_MS = 250;
const TAPS_KEPT = 8;

/**
 * Caso de uso do metrônomo (BR55), igual na web e no app. O som para ao sair da tela e em
 * segundo plano, e só volta com um toque.
 */
export function useMetronome(player: MetronomePlayer): MetronomeController {
  const clock = useClock();
  const visible = useVisible();
  const [pulse, setPulse] = useState<Pulse>(DEFAULT_PULSE);
  const [beat, setBeat] = useState<number | null>(null);
  const [taps, setTaps] = useState<readonly number[]>([]);
  const silenceCurrent = useRef<(() => void) | null>(null);
  const settling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const running = beat !== null;

  const silence = useCallback(() => {
    clearTimeout(settling.current);
    silenceCurrent.current?.();
    silenceCurrent.current = null;
    setBeat(null);
  }, []);

  const sound = (next: Pulse) => {
    silence();
    const { position, stop } = player.start(next);
    const look = setInterval(() => setBeat(beatAt(position(), next)), LOOK_MS);
    silenceCurrent.current = () => {
      clearInterval(look);
      stop();
    };
    setBeat(0);
  };

  useEffect(() => silence, [visible, silence]);

  const change = (next: Pulse) => {
    setPulse(next);
    if (!running) return;
    clearTimeout(settling.current);
    settling.current = setTimeout(() => sound(next), SETTLE_MS);
  };
  const setBpm = (bpm: number) => change({ ...pulse, bpm: clampTempo(bpm) });

  return {
    ...pulse,
    running,
    beat,
    toggle: () => (running ? silence() : sound(pulse)),
    setBpm,
    setBeats: (beats) => change({ ...pulse, beats }),
    tap: () => {
      const next = [...taps, clock().getTime()].slice(-TAPS_KEPT);
      setTaps(next);
      const bpm = tempoFromTaps(next);
      if (bpm !== null) setBpm(bpm);
    },
  };
}
