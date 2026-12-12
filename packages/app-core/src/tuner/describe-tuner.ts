import { noteName, noteOfMidi, type TunerMode, type TunerReading } from '@missa/chords';
import type { Messages } from '@missa/i18n';
import type { MicrophoneFailure } from '../platform/services';

/** O que fazer com a corda; a forma e a cor da tela saem daqui, nunca só a cor. */
export type TunerAction = 'raise' | 'lower' | 'in-tune';

export type TunerDescription =
  | { readonly kind: 'waiting'; readonly prompt: string }
  | {
      readonly kind: 'note';
      /** Em letras, com sustenido e oitava: "E2". */
      readonly note: string;
      /** Com sinal: "−12 cents". */
      readonly deviation: string;
      readonly action: TunerAction;
      readonly actionLabel: string;
      /** Frase para o leitor de tela: "Mi 2, 12 cents abaixo. Aperte a corda." */
      readonly announcement: string;
      readonly sounding: boolean;
    };

function actionOf(cents: number, inTune: boolean): TunerAction {
  if (inTune) return 'in-tune';
  return cents < 0 ? 'raise' : 'lower';
}

function actionLabel(action: TunerAction, mode: TunerMode, t: Messages): string {
  if (action === 'in-tune') return t.tuner.inTune;
  // No cromático nem todo instrumento tem corda: diz onde está, não o que apertar.
  if (mode.kind === 'chromatic') return action === 'raise' ? t.tuner.belowNote : t.tuner.aboveNote;
  return action === 'raise' ? t.tuner.tighten : t.tuner.loosen;
}

/** Textos da leitura, iguais na web e no app (ADR-033). */
export function describeTunerReading(
  reading: TunerReading,
  mode: TunerMode,
  t: Messages,
): TunerDescription {
  if (reading.kind === 'waiting') {
    return {
      kind: 'waiting',
      prompt: mode.kind === 'chromatic' ? t.tuner.playNote : t.tuner.playString,
    };
  }
  const cents = Math.round(reading.cents);
  const action = actionOf(cents, reading.inTune);
  const label = actionLabel(action, mode, t);
  const { pitchClass, octave } = noteOfMidi(reading.note);
  return {
    kind: 'note',
    note: noteName(reading.note),
    deviation: t.tuner.cents(cents),
    action,
    actionLabel: label,
    announcement: t.tuner.announcement(
      t.tuner.spokenNote(pitchClass, octave),
      t.tuner.spokenDeviation(cents),
      label,
    ),
    sounding: reading.sounding,
  };
}

/** O botão que pede o microfone de novo, por falha; sem suporte, não adianta pedir. */
const RETRY_LABELS: Readonly<Record<MicrophoneFailure, (t: Messages) => string | null>> = {
  denied: (t) => t.tuner.allowMicrophone,
  blocked: (t) => t.tuner.tryAgain,
  'no-microphone': (t) => t.tuner.tryAgain,
  busy: (t) => t.tuner.tryAgain,
  unsupported: () => null,
  'needs-gesture': (t) => t.tuner.start,
};

/** O que houve com o microfone e o texto do botão que pede de novo (`retry`), se houver. */
export function describeMicrophoneFailure(
  failure: MicrophoneFailure,
  t: Messages,
): { readonly message: string; readonly retryLabel: string | null } {
  return { message: t.tuner.failures[failure], retryLabel: RETRY_LABELS[failure](t) };
}
