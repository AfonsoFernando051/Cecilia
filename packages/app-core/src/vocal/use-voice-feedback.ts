'use client';

import {
  assessNotes,
  createVoiceReader,
  foldOctave,
  measureHeldNote,
  type PcmBlock,
  type TargetNote,
  type VoiceReading,
} from '@missa/chords';
import {
  WIDEST_TOLERANCE,
  voiceCheckOf,
  type GuideTone,
  type VoiceCheck,
  type WarmupStep,
} from '@missa/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMicrophone, type MicrophoneFailure } from '../platform/services';
import { useMicrophoneCapture } from '../platform/use-microphone-capture';
import {
  addToTotals,
  resultOfHeldNote,
  resultOfNotes,
  driftOf,
  type VoiceDrift,
  type VoiceResult,
  type VoiceTotals,
} from './voice-result';

/** Onde a voz está em relação à nota do momento. */
export type VoicePlace = 'in' | VoiceDrift;

export interface VoiceFeedback {
  /** Há microfone, o app consegue tocar com ele ligado e há o que medir nos passos. */
  readonly available: boolean;
  readonly status: 'off' | 'starting' | 'listening' | 'failed';
  readonly failure: MicrophoneFailure | null;
  /** Pede o microfone. Chame no toque da pessoa. */
  readonly turnOn: () => void;
  readonly turnOff: () => void;
  readonly openSettings: (() => Promise<void>) | null;
  /** Agora, enquanto a pessoa canta; nula quando não se ouve. */
  readonly place: VoicePlace | null;
  /** O último tom cantado neste passo. */
  readonly last: VoiceResult | null;
  /** As notas de todos os tons, para o fim do treino. */
  readonly totals: VoiceTotals;
}

/** A vez de cantar: as notas pedidas e o que se ouviu, em segundos do relógio do aparelho. */
interface Turn {
  readonly targets: readonly TargetNote[];
  readonly readings: VoiceReading[];
}

export interface VoiceFeedbackOptions {
  readonly steps: readonly WarmupStep[];
  /** O passo atual; nulo quando a sessão terminou. */
  readonly stepIndex: number | null;
  /** Até quantos cents de desvio a nota ainda está no lugar. */
  readonly tolerance: number;
}

const NOTHING: VoiceTotals = { inPlace: 0, heard: 0 };
/** Espera depois da última nota: a reação da pessoa e o atraso do aparelho. */
const TAIL_SECONDS = 0.45;
/** Leituras que dizem onde a voz está agora. */
const RECENT_READINGS = 8;
const MIN_RECENT_HEARD = 4;
/** Nota mais curta que isto é rápida demais para a tolerância dos níveis altos. */
const QUICK_NOTE_SECONDS = 0.4;

const nowInSeconds = () => Date.now() / 1000;

/** As notas a cantar, com começo e fim contados de `keyStart`. */
function targetsOf(tones: readonly GuideTone[], keyStart: number): TargetNote[] {
  let start = keyStart;
  return tones.flatMap(({ part, target, seconds }) => {
    const from = start;
    start += seconds;
    return part === 'sing' && target !== null ? [{ midi: target, start: from, end: start }] : [];
  });
}

function measure({ targets, readings }: Turn, check: VoiceCheck, tolerance: number): VoiceResult {
  const held = targets.at(-1);
  if (check === 'notes' || !held) {
    const quick = targets.some(({ start, end }) => end - start < QUICK_NOTE_SECONDS - 1e-6);
    return resultOfNotes(assessNotes(readings, targets), {
      tolerance: quick ? Math.max(tolerance, WIDEST_TOLERANCE) : tolerance,
      asked: targets.length,
    });
  }
  // No vibrato e na nota firme, só a última nota é longa o bastante para medir.
  return resultOfHeldNote(measureHeldNote(readings, held), { check, tolerance, target: held.midi });
}

function placeOf({ targets, readings }: Turn, tolerance: number): VoicePlace | null {
  const recent = readings.slice(-RECENT_READINGS);
  const last = recent.at(-1);
  const target = last && targets.find(({ start, end }) => last.time >= start && last.time < end);
  if (!target) return null;
  const heard = recent.filter(({ pitch }) => pitch !== null).length;
  if (heard < MIN_RECENT_HEARD) return null;
  const cents = centsFrom(recent, target.midi);
  if (Math.abs(cents) <= tolerance) return 'in';
  return driftOf(cents);
}

/** O desvio do meio das leituras até a nota, na oitava mais próxima. */
function centsFrom(readings: readonly VoiceReading[], midi: number): number {
  const semitones = readings
    .flatMap(({ pitch }) => (pitch === null ? [] : [pitch - midi]))
    .sort((a, b) => a - b);
  const middle = semitones[Math.floor(semitones.length / 2)] ?? 0;
  return foldOctave(middle).cents;
}

export interface VoiceFeedbackSession extends VoiceFeedback {
  /** Ouve a vez de cantar de um tom que começou em `keyStart`; devolve como desistir dela. */
  readonly follow: (tones: readonly GuideTone[], keyStart: number, check: VoiceCheck) => () => void;
}

/**
 * Caso de uso do retorno pela voz (BR26, ADR-048): com o microfone ligado pela pessoa, ouve só a
 * vez de cantar de cada tom, mede e descarta. O som não é guardado, e o resultado some ao sair.
 */
export function useVoiceFeedback({
  steps,
  stepIndex,
  tolerance,
}: VoiceFeedbackOptions): VoiceFeedbackSession {
  const microphone = useMicrophone();
  const [on, setOn] = useState(false);
  const [place, setPlace] = useState<VoicePlace | null>(null);
  const [last, setLast] = useState<VoiceResult | null>(null);
  const [totals, setTotals] = useState(NOTHING);
  const reader = useRef(createVoiceReader());
  const turn = useRef<Turn | null>(null);

  const listen = (block: PcmBlock) => {
    const readings = reader.current.push(block);
    const current = turn.current;
    if (!current) return;
    // O bloco acabou de chegar: a última amostra dele é de agora.
    const offset = nowInSeconds() - reader.current.received;
    current.readings.push(...readings.map(({ time, pitch }) => ({ time: time + offset, pitch })));
    setPlace(placeOf(current, tolerance));
  };

  const capture = useMicrophoneCapture({
    enabled: on && stepIndex !== null,
    onStart: () => {
      reader.current = createVoiceReader();
    },
    onBlock: listen,
  });

  useEffect(() => setLast(null), [stepIndex]);

  const follow = useCallback(
    (tones: readonly GuideTone[], keyStart: number, check: VoiceCheck) => {
      const targets = targetsOf(tones, keyStart);
      const first = targets[0];
      const final = targets.at(-1);
      // Retomado no meio da vez de cantar, o tom já não se ouve inteiro.
      if (!first || !final || first.start < nowInSeconds()) return () => undefined;
      const current: Turn = { targets, readings: [] };
      const after = (instant: number) => Math.max(0, instant - nowInSeconds()) * 1000;
      const opening = setTimeout(() => {
        turn.current = current;
        // O resultado do tom anterior não pode passar pelo deste.
        setLast(null);
      }, after(first.start));
      const closing = setTimeout(
        () => {
          turn.current = null;
          setPlace(null);
          const result = measure(current, check, tolerance);
          setLast(result);
          setTotals((sum) => addToTotals(sum, result));
        },
        after(final.end + TAIL_SECONDS),
      );
      return () => {
        clearTimeout(opening);
        clearTimeout(closing);
        turn.current = null;
        setPlace(null);
      };
    },
    [tolerance],
  );

  const { state, retry, openSettings } = capture;
  return {
    available:
      capture.available &&
      microphone?.silencesPlayback !== true &&
      steps.some(({ exercise }) => voiceCheckOf(exercise) !== null),
    status: !on ? 'off' : state.kind === 'idle' ? 'starting' : state.kind,
    failure: on && state.kind === 'failed' ? state.failure : null,
    turnOn: () => {
      if (on) retry();
      else setOn(true);
    },
    turnOff: () => setOn(false),
    openSettings,
    place,
    last,
    totals,
    follow,
  };
}
