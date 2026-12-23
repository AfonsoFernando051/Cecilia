import { foldOctave, type HeldNote, type NoteAssessment } from '@missa/chords';
import type { VoiceCheck } from '@missa/domain';
import type { Messages } from '@missa/i18n';

export type VoiceSide = 'below' | 'above';
/** Para que lado a voz saiu da nota, e se foi muito. */
export type VoiceDrift = VoiceSide | 'far-below' | 'far-above';

/** O que se mediu na voz em um tom do exercício. Mede som; não dá nota à voz. */
export type VoiceResult =
  | { readonly kind: 'unheard' }
  | {
      readonly kind: 'notes';
      readonly inPlace: number;
      /** Só as notas que se ouviram: as outras não contam contra a pessoa. */
      readonly heard: number;
      /** Para que lado foram as que ficaram fora do lugar. */
      readonly tendency: VoiceDrift | null;
      /** A pessoa cantou em outra oitava, o que está certo. */
      readonly octave: VoiceSide | null;
      /** Houve notas rápidas demais para medir. */
      readonly partial: boolean;
    }
  | {
      readonly kind: 'steadiness';
      readonly wander: number;
      readonly level: 'firm' | 'almost' | 'wavering';
      /** Largura da onda, quando foi ela que tirou a nota do reto; em cents para cada lado. */
      readonly wave: number | null;
      /** Para que lado a nota inteira saiu da pedida; nulo no lugar. */
      readonly drift: VoiceDrift | null;
    }
  | {
      readonly kind: 'vibrato';
      readonly rate: number;
      readonly extent: number;
      readonly pace: 'slow' | 'usual' | 'fast';
      readonly drift: VoiceDrift | null;
    }
  | { readonly kind: 'no-vibrato' };

export interface VoiceTotals {
  readonly inPlace: number;
  readonly heard: number;
}

/** Parte das notas que é preciso ouvir para falar do tom. */
const MIN_HEARD_SHARE = 0.5;
/** Variação de uma nota firme e de uma quase firme, em cents; provisórias, a calibrar com vozes. */
const FIRM_CENTS = 20;
const ALMOST_FIRM_CENTS = 40;
/** O vibrato comum tem de 4 a 7 ondas por segundo. */
const USUAL_RATE = { from: 4, to: 7 };
/** Um semitom e meio: daqui em diante é outra nota, não um deslize. */
const FAR_CENTS = 150;

export function driftOf(cents: number): VoiceDrift {
  const side = cents < 0 ? 'below' : 'above';
  return Math.abs(cents) >= FAR_CENTS ? `far-${side}` : side;
}

/** O desvio do meio, para o lado em que ficou a maioria; nulo quando se equilibram. */
function tendencyOf(cents: readonly number[]): VoiceDrift | null {
  const side = sideOf(cents);
  if (!side) return null;
  const sameSide = cents.filter((value) => value < 0 === (side === 'below')).sort((a, b) => a - b);
  const middle = sameSide[Math.floor(sameSide.length / 2)];
  return middle === undefined ? null : driftOf(middle);
}

function sideOf(values: readonly number[]): VoiceSide | null {
  const balance = values.reduce((sum, value) => sum + Math.sign(value), 0);
  if (balance === 0) return null;
  return balance < 0 ? 'below' : 'above';
}

export interface NotesContext {
  /** Até quantos cents de desvio a nota está no lugar. */
  readonly tolerance: number;
  /** Quantas notas o exercício pediu, com as rápidas demais para medir. */
  readonly asked: number;
}

export function resultOfNotes(
  notes: readonly NoteAssessment[],
  { tolerance, asked }: NotesContext,
): VoiceResult {
  const heard = notes.flatMap(({ cents, octaves }) => (cents === null ? [] : [{ cents, octaves }]));
  if (heard.length === 0 || heard.length < MIN_HEARD_SHARE * notes.length) {
    return { kind: 'unheard' };
  }
  const out = heard.filter(({ cents }) => Math.abs(cents) > tolerance);
  const elsewhere = heard.filter(({ octaves }) => octaves !== 0);
  return {
    kind: 'notes',
    inPlace: heard.length - out.length,
    heard: heard.length,
    tendency: tendencyOf(out.map(({ cents }) => cents)),
    octave:
      elsewhere.length * 2 > heard.length ? sideOf(elsewhere.map(({ octaves }) => octaves)) : null,
    partial: notes.length < asked,
  };
}

function steadinessOf(wander: number) {
  if (wander <= FIRM_CENTS) return 'firm';
  return wander <= ALMOST_FIRM_CENTS ? 'almost' : 'wavering';
}

function paceOf(rate: number) {
  if (rate < USUAL_RATE.from) return 'slow';
  return rate <= USUAL_RATE.to ? 'usual' : 'fast';
}

export interface HeldNoteContext {
  readonly check: Exclude<VoiceCheck, 'notes'>;
  readonly tolerance: number;
  /** A nota pedida, em MIDI; vale em qualquer oitava. */
  readonly target: number;
}

/** O quanto a altura variou com a onda do vibrato junto: na nota reta, ela também conta. */
const wanderWithWave = ({ wander, vibrato }: HeldNote) =>
  Math.hypot(wander, (vibrato?.extent ?? 0) / Math.SQRT2);

export function resultOfHeldNote(
  held: HeldNote | null,
  { check, tolerance, target }: HeldNoteContext,
): VoiceResult {
  if (!held) return { kind: 'unheard' };
  const { cents } = foldOctave(held.center - target);
  const drift = Math.abs(cents) > tolerance ? driftOf(cents) : null;
  const { vibrato } = held;
  if (check === 'vibrato') {
    return vibrato
      ? { kind: 'vibrato', ...vibrato, pace: paceOf(vibrato.rate), drift }
      : { kind: 'no-vibrato' };
  }
  const wander = check === 'straight' ? wanderWithWave(held) : held.wander;
  const level = steadinessOf(wander);
  const waved = check === 'straight' && vibrato !== null && level !== 'firm';
  return { kind: 'steadiness', wander, level, wave: waved ? vibrato.extent : null, drift };
}

export function addToTotals(totals: VoiceTotals, result: VoiceResult): VoiceTotals {
  if (result.kind !== 'notes') return totals;
  return { inPlace: totals.inPlace + result.inPlace, heard: totals.heard + result.heard };
}

/** O resultado em uma frase, igual na web e no app. */
export function describeVoiceResult(result: VoiceResult, messages: Messages): string {
  const t = messages.warmup.ear;
  const whole = (value: number) => String(Math.round(value));
  const drifted = (drift: VoiceDrift | null) => (drift ? t.heldDrift(t.drifts[drift]) : '');
  switch (result.kind) {
    case 'unheard':
      return t.unheard;
    case 'notes': {
      const octave = result.octave ? t.octaves[result.octave] : '';
      const out = result.heard - result.inPlace;
      const tendency = result.tendency
        ? t.tendency(t.drifts[result.tendency], out, result.heard)
        : '';
      const partial = result.partial ? t.partial : '';
      return `${t.notes(result.inPlace, result.heard)}${octave}.${tendency}${partial}`;
    }
    case 'steadiness':
      return result.wave === null
        ? t.steadiness[result.level](whole(result.wander)) + drifted(result.drift)
        : t.waved(whole(result.wave)) + drifted(result.drift);
    case 'vibrato':
      return `${t.vibrato(t.decimal(result.rate), whole(result.extent))}${t.paces[result.pace]}${drifted(result.drift)}`;
    case 'no-vibrato':
      return t.noVibrato;
  }
}
