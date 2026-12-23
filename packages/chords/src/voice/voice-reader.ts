import { frequencyOfNote, DEFAULT_REFERENCE_A4 } from '../tuner/pitch';
import { createPitchDetector } from '../tuner/pitch-detector';
import { createSlidingWindow } from '../tuner/sliding-window';
import type { PcmBlock } from '../tuner/tuner';

/** A altura da voz num instante. */
export interface VoiceReading {
  /** Segundos desde a primeira amostra, no meio do trecho analisado. */
  readonly time: number;
  /** Semitons MIDI, com fração; nula quando não se ouve uma voz com clareza. */
  readonly pitch: number | null;
}

/** Leitor de uma captura: recebe os blocos do microfone e devolve as leituras novas. */
export interface VoiceReader {
  /** Segundos de som recebidos até aqui, no mesmo relógio das leituras. */
  readonly received: number;
  push(block: PcmBlock): VoiceReading[];
}

/*
 * Parâmetros da voz (ADR-048), diferentes dos do afinador e medidos com voz sintética. A janela
 * curta acompanha o vibrato; a longa só entra quando a curta não lê, para as notas graves.
 */
const SHORT_WINDOW_SECONDS = 1024 / 48_000;
const HOP_SECONDS = 0.02;
const MIN_CLARITY = 0.7;
const MIN_LEVEL_DB = -50;
/** Mi 2 e Dó 6, com um semitom de folga. */
const LOWEST = frequencyOfNote(39, DEFAULT_REFERENCE_A4);
const HIGHEST = frequencyOfNote(85, DEFAULT_REFERENCE_A4);
/** Abaixo disto a janela curta não tem dois períodos. */
const LOWEST_IN_SHORT_WINDOW = 95;

const midiOf = (frequency: number) => 69 + 12 * Math.log2(frequency / DEFAULT_REFERENCE_A4);

const nearestPowerOfTwo = (value: number) => 2 ** Math.round(Math.log2(value));

function levelOf(samples: Float32Array): number {
  let power = 0;
  for (const sample of samples) power += sample * sample;
  return 10 * Math.log10(power / samples.length);
}

function createAnalysis(sampleRate: number) {
  const short = nearestPowerOfTwo(SHORT_WINDOW_SECONDS * sampleRate);
  const long = 2 * short;
  const hop = Math.min(short, Math.round(HOP_SECONDS * sampleRate));
  const slide = createSlidingWindow({ size: long, hop });
  const range = { sampleRate, maxFrequency: HIGHEST };
  const detectShort = createPitchDetector({
    ...range,
    windowSize: short,
    minFrequency: LOWEST_IN_SHORT_WINDOW,
  });
  const detectLong = createPitchDetector({ ...range, windowSize: long, minFrequency: LOWEST });
  let center = long / 2 - hop;

  function pitchIn(window: Float32Array): number | null {
    // As duas janelas têm o mesmo meio: a leitura vale para o mesmo instante.
    const middle = window.subarray(short / 2, short / 2 + short);
    if (levelOf(middle) < MIN_LEVEL_DB) return null;
    const quick = detectShort(middle);
    if (quick && quick.clarity >= MIN_CLARITY) return midiOf(quick.frequency);
    const slow = detectLong(window);
    return slow && slow.clarity >= MIN_CLARITY ? midiOf(slow.frequency) : null;
  }

  return {
    sampleRate,
    push(samples: Float32Array): VoiceReading[] {
      const readings: VoiceReading[] = [];
      slide(samples, (window) => {
        center += hop;
        readings.push({ time: center / sampleRate, pitch: pitchIn(window) });
      });
      return readings;
    },
  };
}

/**
 * Lê a altura de uma voz por vez, em blocos de PCM. Nada do som é guardado além da janela em
 * análise (BR26). Se a taxa de amostragem mudar, recomeça do zero.
 */
export function createVoiceReader(): VoiceReader {
  let analysis: ReturnType<typeof createAnalysis> | null = null;
  let samplesReceived = 0;
  return {
    get received() {
      return analysis ? samplesReceived / analysis.sampleRate : 0;
    },
    push({ samples, sampleRate }) {
      if (analysis?.sampleRate !== sampleRate) {
        analysis = createAnalysis(sampleRate);
        samplesReceived = 0;
      }
      samplesReceived += samples.length;
      return analysis.push(samples);
    },
  };
}
