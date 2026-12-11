import { createAutocorrelation } from './autocorrelation';

/** Frequência estimada e a confiança dela: a claridade, de 0 a 1 (McLeod e Wyvill, 2005). */
export interface PitchEstimate {
  readonly frequency: number;
  readonly clarity: number;
}

export interface DetectorSettings {
  /** Amostras por segundo, a que a plataforma entregar. */
  readonly sampleRate: number;
  /** Amostras por janela; potência de 2. O período mais longo lido é metade dela. */
  readonly windowSize: number;
  /** Fora desta faixa não há estimativa: nem a oitava de baixo, nem um harmônico. */
  readonly minFrequency: number;
  readonly maxFrequency: number;
}

/**
 * Constante k do MPM: vale o primeiro máximo-chave com ao menos 90% do maior. Mais baixa, erra
 * para a oitava de cima; mais alta, para a de baixo (ADR-033).
 */
const KEY_MAXIMUM_RATIO = 0.9;
/**
 * Parte do topo do pico usada no ajuste da parábola. Com três pontos só, o ruído desloca muito
 * o vértice dos picos largos das notas graves; com o topo inteiro, a forma não é mais parábola.
 */
const PEAK_FIT_DROP = 0.01;

/** Copia a janela sem o deslocamento DC e devolve a energia que sobrou. */
function center(window: Float32Array, centered: Float64Array): number {
  let sum = 0;
  for (const sample of window) sum += sample;
  const mean = sum / window.length;
  let energy = 0;
  for (let index = 0; index < window.length; index += 1) {
    const value = (window[index] ?? 0) - mean;
    centered[index] = value;
    energy += value * value;
  }
  return energy;
}

/**
 * Função de diferença quadrática normalizada: n(τ) = 2·r(τ) / m(τ), com
 * m(τ) = Σ (x[j]² + x[j+τ]²). Fica entre −1 e 1 e vale 1 num atraso de período exato.
 */
function fillNsdf(
  centered: Float64Array,
  autocorrelation: Float64Array,
  energy: number,
  nsdf: Float64Array,
): void {
  const last = centered.length - 1;
  let normalizer = 2 * energy;
  for (let lag = 0; lag < nsdf.length; lag += 1) {
    nsdf[lag] = normalizer > 0 ? (2 * (autocorrelation[lag] ?? 0)) / normalizer : 0;
    normalizer -= (centered[last - lag] ?? 0) ** 2 + (centered[lag] ?? 0) ** 2;
  }
}

function isLocalMaximum(nsdf: Float64Array, lag: number): boolean {
  const value = nsdf[lag] ?? 0;
  return value > (nsdf[lag - 1] ?? 0) && value >= (nsdf[lag + 1] ?? 0);
}

/**
 * Os máximos-chave: o maior máximo local de cada trecho positivo da NSDF, depois do primeiro
 * cruzamento por zero (o trecho do atraso 0 não é período).
 */
function keyMaxima(nsdf: Float64Array): number[] {
  const end = nsdf.length - 1;
  const found: number[] = [];
  let lag = 1;
  while (lag < end && (nsdf[lag] ?? 0) > 0) lag += 1;
  while (lag < end) {
    while (lag < end && (nsdf[lag] ?? 0) <= 0) lag += 1;
    let best = -1;
    for (; lag < end && (nsdf[lag] ?? 0) > 0; lag += 1) {
      if (isLocalMaximum(nsdf, lag) && (best < 0 || (nsdf[lag] ?? 0) > (nsdf[best] ?? 0))) {
        best = lag;
      }
    }
    if (best > 0) found.push(best);
  }
  return found;
}

/** Valor do pico refinado pela parábola dos três pontos vizinhos (a claridade). */
function peakValue(nsdf: Float64Array, lag: number): number {
  const before = nsdf[lag - 1] ?? 0;
  const at = nsdf[lag] ?? 0;
  const after = nsdf[lag + 1] ?? 0;
  const curvature = before - 2 * at + after;
  if (curvature === 0) return at;
  const offset = (before - after) / (2 * curvature);
  return at - ((before - after) * offset) / 4;
}

/**
 * Atraso do vértice do pico, por mínimos quadrados de uma parábola sobre o topo do pico (os
 * pontos a até `PEAK_FIT_DROP` abaixo dele).
 */
function peakLag(nsdf: Float64Array, lag: number): number {
  const top = (nsdf[lag] ?? 0) - PEAK_FIT_DROP;
  let reach = 1;
  while (
    lag - reach - 1 >= 0 &&
    lag + reach + 1 < nsdf.length &&
    (nsdf[lag - reach - 1] ?? 0) >= top &&
    (nsdf[lag + reach + 1] ?? 0) >= top
  ) {
    reach += 1;
  }
  let count = 0;
  let sumX2 = 0;
  let sumX4 = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2Y = 0;
  for (let x = -reach; x <= reach; x += 1) {
    const y = nsdf[lag + x] ?? 0;
    count += 1;
    sumX2 += x * x;
    sumX4 += x ** 4;
    sumY += y;
    sumXY += x * y;
    sumX2Y += x * x * y;
  }
  const slope = sumXY / sumX2;
  const curvature = (count * sumX2Y - sumX2 * sumY) / (count * sumX4 - sumX2 * sumX2);
  return curvature < 0 ? lag - slope / (2 * curvature) : lag;
}

/** O período pelo MPM: o primeiro máximo-chave com ao menos k vezes o maior. */
function choosePeriod(nsdf: Float64Array): { lag: number; clarity: number } | null {
  const candidates = keyMaxima(nsdf).map((lag) => ({ lag, clarity: peakValue(nsdf, lag) }));
  const highest = Math.max(...candidates.map((candidate) => candidate.clarity));
  return candidates.find((candidate) => candidate.clarity >= KEY_MAXIMUM_RATIO * highest) ?? null;
}

/**
 * Mede o período num múltiplo dele, o mais longo que cabe na NSDF: o erro do vértice se divide
 * pelo múltiplo, o que importa nas notas agudas, de período curto.
 */
function refinePeriod(nsdf: Float64Array, lag: number): number {
  const period = peakLag(nsdf, lag);
  const multiple = Math.floor((nsdf.length - 2 - period / 2) / period);
  if (multiple < 2) return period;
  const from = Math.max(1, Math.round(multiple * period - period / 2));
  const to = Math.min(nsdf.length - 2, Math.round(multiple * period + period / 2));
  let best = from;
  for (let candidate = from; candidate <= to; candidate += 1) {
    if ((nsdf[candidate] ?? 0) > (nsdf[best] ?? 0)) best = candidate;
  }
  if (best === from || best === to) return period;
  return peakLag(nsdf, best) / multiple;
}

function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 1 && (value & (value - 1)) === 0;
}

/**
 * Detector de altura McLeod (MPM). Cria os buffers uma vez para a taxa e o tamanho de janela;
 * cada chamada analisa uma janela e não guarda nada dela.
 */
export function createPitchDetector(
  settings: DetectorSettings,
): (window: Float32Array) => PitchEstimate | null {
  const { sampleRate, windowSize, minFrequency, maxFrequency } = settings;
  if (!isPowerOfTwo(windowSize)) throw new RangeError('window size must be a power of two');
  const autocorrelate = createAutocorrelation(windowSize);
  const centered = new Float64Array(windowSize);
  const nsdf = new Float64Array(windowSize / 2 + 1);

  return (window) => {
    if (window.length !== windowSize) throw new RangeError(`expected ${windowSize} samples`);
    const energy = center(window, centered);
    if (energy === 0) return null;
    fillNsdf(centered, autocorrelate(centered), energy, nsdf);
    const chosen = choosePeriod(nsdf);
    if (!chosen) return null;
    const frequency = sampleRate / refinePeriod(nsdf, chosen.lag);
    if (frequency < minFrequency || frequency > maxFrequency) return null;
    return { frequency, clarity: chosen.clarity };
  };
}
