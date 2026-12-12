import { analysisPlan } from './analysis-plan';
import { isReferenceA4 } from './pitch';
import { createPitchDetector } from './pitch-detector';
import {
  initialTunerState,
  nextTunerReading,
  type TunerInput,
  type TunerReading,
  type TunerSettings,
} from './reading';
import { createSlidingWindow } from './sliding-window';

/** Um trecho do som do microfone: mono, com amostras de −1 a 1. */
export interface PcmBlock {
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

/** Afinador de uma captura: recebe os blocos e devolve a leitura atual. */
export interface Tuner {
  push(block: PcmBlock): TunerReading;
}

const MILLISECONDS = 1000;
const DECIBELS_PER_AMPLITUDE_DECADE = 20;

/** Nível RMS em dBFS das `hop` amostras mais novas, sem o deslocamento DC da janela. */
function newestLevel(window: Float32Array, hop: number): number {
  let sum = 0;
  for (const sample of window) sum += sample;
  const mean = sum / window.length;
  let power = 0;
  for (let index = window.length - hop; index < window.length; index += 1) {
    power += ((window[index] ?? 0) - mean) ** 2;
  }
  return DECIBELS_PER_AMPLITUDE_DECADE * Math.log10(Math.sqrt(power / hop));
}

/** Janela, detector e relógio de uma taxa de amostragem. O tempo vem das amostras contadas. */
function createAnalysis(settings: TunerSettings, sampleRate: number) {
  const plan = analysisPlan(settings, sampleRate);
  const slide = createSlidingWindow({ size: plan.windowSize, hop: plan.hop });
  const detect = createPitchDetector({ sampleRate, ...plan });
  let windowEnd = plan.windowSize - plan.hop;

  return {
    sampleRate,
    push(samples: Float32Array, onInput: (input: TunerInput) => void): void {
      slide(samples, (window) => {
        windowEnd += plan.hop;
        onInput({
          time: (windowEnd / sampleRate) * MILLISECONDS,
          level: newestLevel(window, plan.hop),
          pitch: detect(window),
        });
      });
    },
  };
}

/**
 * Afinador completo sobre blocos de PCM (ADR-033). Nada do som é guardado além da janela em
 * análise. Se a taxa de amostragem mudar, recomeça do zero.
 */
export function createTuner(settings: TunerSettings): Tuner {
  if (!isReferenceA4(settings.referenceA4)) {
    throw new RangeError('the reference A4 must be between 430 and 450 Hz');
  }
  let analysis: ReturnType<typeof createAnalysis> | null = null;
  let state = initialTunerState;

  return {
    push({ samples, sampleRate }) {
      if (analysis?.sampleRate !== sampleRate) {
        analysis = createAnalysis(settings, sampleRate);
        state = initialTunerState;
      }
      analysis.push(samples, (input) => {
        state = nextTunerReading(state, input, settings);
      });
      return state.reading;
    },
  };
}
