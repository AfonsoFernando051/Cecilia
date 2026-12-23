import type { Pulse } from '@missa/chords';

/** A faixa dos metrônomos de sempre, do largo ao prestíssimo. */
export const MIN_BPM = 40;
export const MAX_BPM = 208;
export const DEFAULT_PULSE: Pulse = { bpm: 80, beats: 4 };
/** Batidas por compasso; uma só é a pulsação sem acento. */
export const BAR_BEATS = [1, 2, 3, 4, 6] as const;

/** Quantos intervalos entre toques contam: poucos, para seguir quem muda de andamento. */
const TAP_INTERVALS = 4;
/** Mais que isso entre dois toques é uma nova contagem. */
const TAP_PAUSE_MS = 2000;
/** Folga do arredondamento, para a batida não aparecer atrasada na virada. */
const ROUNDING = 1e-6;

export const clampTempo = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));

/** A batida do compasso que soa a `seconds` do começo, a partir de 0. */
export function beatAt(seconds: number, { bpm, beats }: Pulse): number {
  return Math.floor((Math.max(0, seconds) * bpm) / 60 + ROUNDING) % beats;
}

/** O andamento dos toques da pessoa, dados em milissegundos; nulo enquanto não há dois seguidos. */
export function tempoFromTaps(taps: readonly number[]): number | null {
  const recent = taps
    .slice(1)
    .map((tap, index) => tap - (taps[index] ?? tap))
    .reduce<readonly number[]>(
      (kept, interval) => (interval > TAP_PAUSE_MS ? [] : [...kept, interval]),
      [],
    )
    .slice(-TAP_INTERVALS);
  if (recent.length === 0) return null;
  const average = recent.reduce((sum, interval) => sum + interval, 0) / recent.length;
  return clampTempo(60_000 / average);
}
