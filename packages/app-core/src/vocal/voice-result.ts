import type { HeldNote, NoteAssessment } from '@missa/chords';
import type { VoiceCheck } from '@missa/domain';
import type { Messages } from '@missa/i18n';

export type VoiceSide = 'below' | 'above';

/** O que se mediu na voz em um tom do exercício. Mede som; não dá nota à voz. */
export type VoiceResult =
  | { readonly kind: 'unheard' }
  | {
      readonly kind: 'notes';
      readonly inPlace: number;
      /** Só as notas que se ouviram: as outras não contam contra a pessoa. */
      readonly heard: number;
      /** Para que lado foram as que ficaram fora do lugar. */
      readonly tendency: VoiceSide | null;
      /** A pessoa cantou em outra oitava, o que está certo. */
      readonly octave: VoiceSide | null;
    }
  | {
      readonly kind: 'steadiness';
      readonly wander: number;
      readonly level: 'firm' | 'almost' | 'wavering';
    }
  | {
      readonly kind: 'vibrato';
      readonly rate: number;
      readonly extent: number;
      readonly pace: 'slow' | 'usual' | 'fast';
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

function sideOf(values: readonly number[]): VoiceSide | null {
  const balance = values.reduce((sum, value) => sum + Math.sign(value), 0);
  if (balance === 0) return null;
  return balance < 0 ? 'below' : 'above';
}

export function resultOfNotes(notes: readonly NoteAssessment[], tolerance: number): VoiceResult {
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
    tendency: sideOf(out.map(({ cents }) => cents)),
    octave:
      elsewhere.length * 2 > heard.length ? sideOf(elsewhere.map(({ octaves }) => octaves)) : null,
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

export function resultOfHeldNote(
  held: HeldNote | null,
  check: Exclude<VoiceCheck, 'notes'>,
): VoiceResult {
  if (!held) return { kind: 'unheard' };
  const { wander, vibrato } = held;
  if (check === 'steadiness') return { kind: 'steadiness', wander, level: steadinessOf(wander) };
  return vibrato
    ? { kind: 'vibrato', ...vibrato, pace: paceOf(vibrato.rate) }
    : { kind: 'no-vibrato' };
}

export function addToTotals(totals: VoiceTotals, result: VoiceResult): VoiceTotals {
  if (result.kind !== 'notes') return totals;
  return { inPlace: totals.inPlace + result.inPlace, heard: totals.heard + result.heard };
}

/** O resultado em uma frase, igual na web e no app. */
export function describeVoiceResult(result: VoiceResult, messages: Messages): string {
  const t = messages.warmup.ear;
  const whole = (value: number) => String(Math.round(value));
  switch (result.kind) {
    case 'unheard':
      return t.unheard;
    case 'notes': {
      const octave = result.octave ? t.octaves[result.octave] : '';
      const tendency = result.tendency ? t.tendencies[result.tendency] : '';
      return `${t.notes(result.inPlace, result.heard)}${octave}.${tendency}`;
    }
    case 'steadiness':
      return t.steadiness[result.level](whole(result.wander));
    case 'vibrato':
      return `${t.vibrato(t.decimal(result.rate), whole(result.extent))}${t.paces[result.pace]}`;
    case 'no-vibrato':
      return t.noVibrato;
  }
}
