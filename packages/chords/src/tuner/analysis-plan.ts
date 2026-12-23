import { frequencyOfNote } from './pitch';
import type { TunerSettings } from './reading';
import { TUNINGS } from './tunings';

/** Como analisar o som de um modo a uma taxa de amostragem. */
export interface AnalysisPlan {
  /** Amostras por janela: potência de 2. */
  readonly windowSize: number;
  /** Amostras novas entre duas análises. */
  readonly hop: number;
  readonly minFrequency: number;
  readonly maxFrequency: number;
}

// Calibrados nos testes (ADR-033).
/** B0, a corda mais grave do baixo de cinco cordas, e C7: a faixa do modo cromático. */
const CHROMATIC_LOWEST = 23;
const CHROMATIC_HIGHEST = 96;
/** No cromático, aceita até meio semitom além das notas extremas: ainda são elas. */
const CHROMATIC_MARGIN = 0.5;
/** No modo por instrumento, seis semitons abaixo da corda mais grave e acima da mais aguda. */
const STRING_MARGIN = 6;
/** O MPM lê com cerca de dois períodos; dois e meio dão folga sem alongar a latência. */
const PERIODS_PER_WINDOW = 2.5;
/** Janelas curtas demais deixam o ruído pesar; 1.024 amostras são ~21 ms. */
const MIN_WINDOW_SIZE = 1024;
const HOP_SECONDS = 0.02;

function notesOf({ mode }: TunerSettings): { lowest: number; highest: number; margin: number } {
  if (mode.kind === 'chromatic') {
    return { lowest: CHROMATIC_LOWEST, highest: CHROMATIC_HIGHEST, margin: CHROMATIC_MARGIN };
  }
  const strings = TUNINGS[mode.tuning].strings;
  return { lowest: Math.min(...strings), highest: Math.max(...strings), margin: STRING_MARGIN };
}

function windowSizeFor(sampleRate: number, lowestFrequency: number): number {
  const needed = (PERIODS_PER_WINDOW * sampleRate) / lowestFrequency;
  let size = MIN_WINDOW_SIZE;
  while (size < needed) size *= 2;
  return size;
}

/** Janela, salto e faixa de frequências da análise (ADR-033). */
export function analysisPlan(settings: TunerSettings, sampleRate: number): AnalysisPlan {
  const { lowest, highest, margin } = notesOf(settings);
  const windowSize = windowSizeFor(sampleRate, frequencyOfNote(lowest, settings.referenceA4));
  return {
    windowSize,
    hop: Math.min(windowSize, Math.round(sampleRate * HOP_SECONDS)),
    minFrequency: frequencyOfNote(lowest - margin, settings.referenceA4),
    maxFrequency: frequencyOfNote(highest + margin, settings.referenceA4),
  };
}
