import { createAutocorrelation } from './autocorrelation';
import { peakHeight, peakPosition } from './peak';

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

/*
 * Laço numérico quente: todo índice lido fica dentro dos buffers, de tamanho conferido na
 * criação. As leituras usam `as number`, que só desfaz o `| undefined` de
 * `noUncheckedIndexedAccess`; um índice errado daria NaN, que os testes pegam, e não um zero
 * silencioso.
 */

/** Copia a janela sem o deslocamento DC e devolve a energia que sobrou. */
function center(window: Float32Array, centered: Float64Array): number {
  let sum = 0;
  for (const sample of window) sum += sample;
  const mean = sum / window.length;
  let energy = 0;
  for (let index = 0; index < window.length; index += 1) {
    const value = (window[index] as number) - mean;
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
  // Até metade da janela, m(τ) soma cada amostra ao menos uma vez: nunca fica abaixo da energia.
  let normalizer = 2 * energy;
  for (let lag = 0; lag < nsdf.length; lag += 1) {
    nsdf[lag] = (2 * (autocorrelation[lag] as number)) / normalizer;
    normalizer -= (centered[last - lag] as number) ** 2 + (centered[lag] as number) ** 2;
  }
}

function isLocalMaximum(nsdf: Float64Array, lag: number): boolean {
  const value = nsdf[lag] as number;
  return value > (nsdf[lag - 1] as number) && value >= (nsdf[lag + 1] as number);
}

/**
 * Os máximos-chave: o maior máximo local de cada trecho positivo da NSDF, depois do primeiro
 * cruzamento por zero (o trecho do atraso 0 não é período).
 */
function keyMaxima(nsdf: Float64Array): number[] {
  const end = nsdf.length - 1;
  const found: number[] = [];
  let lag = 1;
  while (lag < end && (nsdf[lag] as number) > 0) lag += 1;
  while (lag < end) {
    while (lag < end && (nsdf[lag] as number) <= 0) lag += 1;
    let best = -1;
    for (; lag < end && (nsdf[lag] as number) > 0; lag += 1) {
      if (
        isLocalMaximum(nsdf, lag) &&
        (best < 0 || (nsdf[lag] as number) > (nsdf[best] as number))
      ) {
        best = lag;
      }
    }
    if (best > 0) found.push(best);
  }
  return found;
}

/** O período pelo MPM: o primeiro máximo-chave com ao menos k vezes o maior. */
function choosePeriod(nsdf: Float64Array): { lag: number; clarity: number } | null {
  const candidates = keyMaxima(nsdf).map((lag) => ({ lag, clarity: peakHeight(nsdf, lag) }));
  const highest = Math.max(...candidates.map((candidate) => candidate.clarity));
  return candidates.find((candidate) => candidate.clarity >= KEY_MAXIMUM_RATIO * highest) ?? null;
}

/**
 * Mede o período num múltiplo dele, o mais longo que cabe na NSDF: o erro do vértice se divide
 * pelo múltiplo, o que importa nas notas agudas, de período curto.
 */
function refinePeriod(nsdf: Float64Array, lag: number): number {
  const period = peakPosition(nsdf, lag);
  const multiple = Math.floor((nsdf.length - 2 - period / 2) / period);
  if (multiple < 2) return period;
  const from = Math.max(1, Math.round(multiple * period - period / 2));
  const to = Math.min(nsdf.length - 2, Math.round(multiple * period + period / 2));
  let best = from;
  for (let candidate = from; candidate <= to; candidate += 1) {
    if ((nsdf[candidate] as number) > (nsdf[best] as number)) best = candidate;
  }
  if (best === from || best === to) return period;
  return peakPosition(nsdf, best) / multiple;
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
