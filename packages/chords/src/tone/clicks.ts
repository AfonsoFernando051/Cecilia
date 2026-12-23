import { wavOf } from './wav';

/** A pulsação do metrônomo: batidas por minuto e batidas em cada compasso. */
export interface Pulse {
  readonly bpm: number;
  readonly beats: number;
}

const CLICK_SECONDS = 0.04;
/** Queda do estalo: curto e seco, para marcar o instante sem virar nota. */
const DECAY_SECONDS = 0.008;

interface Click {
  readonly hertz: number;
  readonly volume: number;
}

/** Agudos o bastante para o alto-falante do celular. O primeiro tempo é mais agudo e forte. */
const ACCENT: Click = { hertz: 1600, volume: 0.9 };
const BEAT: Click = { hertz: 1000, volume: 0.6 };

function writeClick(section: Float32Array, { hertz, volume }: Click, sampleRate: number) {
  const length = Math.min(section.length, Math.round(CLICK_SECONDS * sampleRate));
  for (let i = 0; i < length; i += 1) {
    const seconds = i / sampleRate;
    section[i] =
      volume * Math.exp(-seconds / DECAY_SECONDS) * Math.sin(2 * Math.PI * hertz * seconds);
  }
}

/** Um compasso inteiro em amostras mono: tocado em repetição, não atrasa nem adianta. */
export function clickBar({ bpm, beats }: Pulse, sampleRate: number): Float32Array {
  const beatSamples = (60 / bpm) * sampleRate;
  const samples = new Float32Array(Math.round(beats * beatSamples));
  for (let beat = 0; beat < beats; beat += 1) {
    const accented = beat === 0 && beats > 1;
    writeClick(
      samples.subarray(Math.round(beat * beatSamples)),
      accented ? ACCENT : BEAT,
      sampleRate,
    );
  }
  return samples;
}

/** Compassos inteiros em WAV, por pelo menos `seconds`, para onde não há síntese de som. */
export function clicksWav(pulse: Pulse, sampleRate: number, seconds: number): Uint8Array {
  const bar = clickBar(pulse, sampleRate);
  return wavOf(bar, sampleRate, Math.ceil((seconds * sampleRate) / bar.length));
}
