import { median } from './median';
import type { VoiceReading } from './voice-reader';

export interface Vibrato {
  /** Ondas por segundo. */
  readonly rate: number;
  /** Quanto a altura vai para cada lado, em cents. */
  readonly extent: number;
}

export interface HeldNote {
  /** O centro da nota cantada, em semitons MIDI com fração. */
  readonly center: number;
  /** Desvio típico da altura em torno do próprio centro, em cents, sem contar o vibrato. */
  readonly wander: number;
  /** Nulo quando não há uma onda regular. */
  readonly vibrato: Vibrato | null;
}

/** Sem a entrada e a saída, que escorregam em qualquer voz. */
const ENTRY_SECONDS = 0.3;
const EXIT_SECONDS = 0.15;
const SHORTEST_SECONDS = 0.8;
const MIN_HEARD_SHARE = 0.6;
/** Leitura a mais de três semitons do centro é outra coisa: um ruído ou uma oitava errada. */
const STRAY_CENTS = 300;
/** Ondas mais lentas são balanço da altura, e mais rápidas, tremor. */
const RATES = { from: 3.5, to: 8.5, step: 0.05 };
/** Abaixo disto a onda mal se ouve. */
const MIN_EXTENT_CENTS = 15;
/** Parte da oscilação que uma única onda precisa explicar para ser vibrato. */
const MIN_REGULARITY = 0.5;

interface Point {
  readonly time: number;
  readonly cents: number;
}

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const spread = (points: readonly Point[]) =>
  Math.sqrt(mean(points.map(({ cents }) => cents * cents)));

/** Tira o centro e a inclinação: uma nota que cede devagar não é vibrato. */
function withoutTrend(points: readonly Point[]): Point[] {
  const time = mean(points.map((point) => point.time));
  const cents = mean(points.map((point) => point.cents));
  const slope =
    points.reduce((sum, point) => sum + (point.time - time) * (point.cents - cents), 0) /
    points.reduce((sum, point) => sum + (point.time - time) ** 2, 0);
  return points.map((point) => ({
    time: point.time,
    cents: point.cents - cents - slope * (point.time - time),
  }));
}

/** Amplitude da onda de `rate` hertz que melhor se ajusta à altura. */
function amplitudeAt(points: readonly Point[], rate: number): number {
  let cosine = 0;
  let sine = 0;
  for (const { time, cents } of points) {
    cosine += cents * Math.cos(2 * Math.PI * rate * time);
    sine += cents * Math.sin(2 * Math.PI * rate * time);
  }
  return (2 * Math.hypot(cosine, sine)) / points.length;
}

function findVibrato(points: readonly Point[]): Vibrato | null {
  const level = withoutTrend(points);
  let best: Vibrato = { rate: 0, extent: 0 };
  for (let rate = RATES.from; rate <= RATES.to; rate += RATES.step) {
    const extent = amplitudeAt(level, rate);
    if (extent > best.extent) best = { rate, extent };
  }
  // A potência de uma onda é metade do quadrado da amplitude.
  const regularity = best.extent ** 2 / 2 / spread(level) ** 2;
  const atEdge = best.rate <= RATES.from + RATES.step / 2;
  return best.extent >= MIN_EXTENT_CENTS && regularity >= MIN_REGULARITY && !atEdge ? best : null;
}

/** Tira da altura a onda do vibrato, para o que sobra dizer se a nota ficou firme. */
function withoutWave(points: readonly Point[], rate: number): Point[] {
  const angle = (time: number) => 2 * Math.PI * rate * time;
  const cosine = 2 * mean(points.map(({ time, cents }) => cents * Math.cos(angle(time))));
  const sine = 2 * mean(points.map(({ time, cents }) => cents * Math.sin(angle(time))));
  return points.map(({ time, cents }) => ({
    time,
    cents: cents - cosine * Math.cos(angle(time)) - sine * Math.sin(angle(time)),
  }));
}

/** O quanto uma nota longa ficou firme e, se houver, o vibrato dela. Nulo se mal se ouviu. */
export function measureHeldNote(
  readings: readonly VoiceReading[],
  { start, end }: { readonly start: number; readonly end: number },
): HeldNote | null {
  const from = start + ENTRY_SECONDS;
  const to = end - EXIT_SECONDS;
  const inside = readings.filter(({ time }) => time >= from && time < to);
  const center = median(inside.flatMap(({ pitch }) => (pitch === null ? [] : [pitch])));
  if (center === null) return null;
  const points = inside.flatMap(({ time, pitch }) => {
    const cents = pitch === null ? Infinity : (pitch - center) * 100;
    return Math.abs(cents) < STRAY_CENTS ? [{ time, cents }] : [];
  });
  if (to - from < SHORTEST_SECONDS || points.length < MIN_HEARD_SHARE * inside.length) return null;

  const vibrato = findVibrato(points);
  const average = mean(points.map((point) => point.cents));
  const centered = points.map(({ time, cents }) => ({
    time,
    cents: cents - average,
  }));
  return {
    center,
    wander: spread(vibrato ? withoutWave(centered, vibrato.rate) : centered),
    vibrato,
  };
}
