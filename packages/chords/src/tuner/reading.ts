import { centsBetween, frequencyOfNote } from './pitch';
import type { PitchEstimate } from './pitch-detector';
import { chooseTarget, type TunerMode, type TunerTarget } from './target';

export type { TunerMode } from './target';

export interface TunerSettings {
  readonly mode: TunerMode;
  /** Lá de referência, de 430 a 450 Hz. */
  readonly referenceA4: number;
}

/** O resultado de uma análise. */
export interface TunerInput {
  /** Fim da janela analisada, em milissegundos desde o início da captura. */
  readonly time: number;
  /** Nível RMS das amostras mais novas, em dBFS. */
  readonly level: number;
  readonly pitch: PitchEstimate | null;
}

/** O que a tela mostra. */
export type TunerReading =
  | { readonly kind: 'waiting' }
  | {
      readonly kind: 'note';
      /** Número MIDI da nota ou da corda-alvo. */
      readonly note: number;
      /** Posição da corda-alvo na afinação; `null` no cromático. */
      readonly string: number | null;
      /** Desvio suavizado até a nota-alvo; negativo quando está abaixo. */
      readonly cents: number;
      readonly inTune: boolean;
      /** Falso quando a última leitura ficou na tela, mas o som parou. */
      readonly sounding: boolean;
    };

export interface TunerState {
  readonly reading: TunerReading;
  /** Últimas frequências válidas desde que o som voltou, para a mediana. */
  readonly recent: readonly number[];
  readonly lastSoundAt: number;
  readonly previousLevel: number;
  readonly attackUntil: number;
}

// Parâmetros calibrados nos testes (ADR-033).
/** Portão de nível: abaixo disso, é silêncio. */
const MIN_LEVEL_DB = -50;
/** Portão de claridade: abaixo disso, a estimativa não vale. */
const MIN_CLARITY = 0.9;
/** Subida brusca de energia entre duas análises: uma corda beliscada agora. */
const ATTACK_RISE_DB = 6;
/** Depois do ataque, a corda soa mais aguda; essas estimativas são descartadas. */
const ATTACK_HOLD_MS = 60;
/** Mediana das últimas cinco estimativas: elimina um salto isolado de oitava. */
const MEDIAN_SIZE = 5;
/** Antes de três estimativas, uma só poderia estar errada; nada aparece. */
const MIN_ESTIMATES = 3;
/** Peso da estimativa nova na média exponencial dos cents. */
const SMOOTHING = 0.3;
/** Afinado entra em ±5 cents e só sai acima de ±8, para não piscar. */
const IN_TUNE_ENTER_CENTS = 5;
const IN_TUNE_EXIT_CENTS = 8;
/** Depois de 1,5 s sem som, a tela volta a pedir uma nota. */
const SILENCE_RESET_MS = 1500;

export const initialTunerState: TunerState = {
  reading: { kind: 'waiting' },
  recent: [],
  lastSoundAt: Number.NEGATIVE_INFINITY,
  previousLevel: Number.NEGATIVE_INFINITY,
  attackUntil: Number.NEGATIVE_INFINITY,
};

type NoteReading = Extract<TunerReading, { kind: 'note' }>;

function isValid(input: TunerInput): input is TunerInput & { pitch: PitchEstimate } {
  return input.pitch !== null && input.level >= MIN_LEVEL_DB && input.pitch.clarity >= MIN_CLARITY;
}

/** Mediana das estimativas recentes, sempre de uma quantidade ímpar (3 ou 5). */
function medianOf(recent: readonly number[]): number {
  const odd = recent.length % 2 === 0 ? recent.slice(1) : recent;
  const sorted = [...odd].sort((first, second) => first - second);
  // Só é chamada com três estimativas ou mais: o meio sempre existe.
  return sorted[(sorted.length - 1) / 2] as number;
}

function isInTune(cents: number, wasInTune: boolean): boolean {
  return Math.abs(cents) <= (wasInTune ? IN_TUNE_EXIT_CENTS : IN_TUNE_ENTER_CENTS);
}

function silence(state: TunerState, time: number): TunerState {
  const { reading } = state;
  const quiet = { ...state, recent: [] };
  if (reading.kind === 'waiting') return quiet;
  if (time - state.lastSoundAt >= SILENCE_RESET_MS)
    return { ...quiet, reading: { kind: 'waiting' } };
  return { ...quiet, reading: { ...reading, sounding: false } };
}

function follow(
  previous: NoteReading | null,
  target: TunerTarget,
  cents: number,
): Omit<NoteReading, 'kind' | 'note' | 'string' | 'sounding'> {
  const sameTarget =
    previous !== null && previous.note === target.note && previous.string === target.string;
  if (!sameTarget) return { cents, inTune: isInTune(cents, false) };
  const smoothed = previous.cents + SMOOTHING * (cents - previous.cents);
  return { cents: smoothed, inTune: isInTune(smoothed, previous.inTune) };
}

function sound(
  state: TunerState,
  input: TunerInput & { pitch: PitchEstimate },
  settings: TunerSettings,
): TunerState {
  const recent = [...state.recent, input.pitch.frequency].slice(-MEDIAN_SIZE);
  const heard = { ...state, recent, lastSoundAt: input.time };
  if (recent.length < MIN_ESTIMATES) return heard;

  const frequency = medianOf(recent);
  // Depois de um silêncio, recomeça: sem histerese nem suavização do que soava antes.
  const previous = state.reading.kind === 'note' && state.reading.sounding ? state.reading : null;
  const target = chooseTarget(frequency, previous, settings);
  const cents = centsBetween(frequency, frequencyOfNote(target.note, settings.referenceA4));
  return {
    ...heard,
    reading: { kind: 'note', ...target, ...follow(previous, target, cents), sounding: true },
  };
}

/**
 * Próximo estado do afinador depois de uma análise (ADR-033): portão de nível e claridade,
 * descarte do ataque, mediana e média exponencial, histerese da nota e do afinado, silêncio.
 * Pura: não altera o estado recebido.
 */
export function nextTunerReading(
  state: TunerState,
  input: TunerInput,
  settings: TunerSettings,
): TunerState {
  const attackUntil =
    input.level - state.previousLevel >= ATTACK_RISE_DB
      ? input.time + ATTACK_HOLD_MS
      : state.attackUntil;
  const current = { ...state, previousLevel: input.level, attackUntil };
  if (input.time < attackUntil) return current;
  if (!isValid(input)) return silence(current, input.time);
  return sound(current, input, settings);
}
