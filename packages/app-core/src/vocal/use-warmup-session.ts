'use client';

import { tonesFrom, type Tone } from '@missa/chords';
import {
  breathAt,
  guideOf,
  guideSeconds,
  nextSession,
  repetitionAt,
  startSession,
  voiceCheckOf,
  WIDEST_TOLERANCE,
  type BreathCue,
  type GuideChoice,
  type GuidePart,
  type GuideTone,
  type SessionAction,
  type VocalTempo,
  type Voice,
  type VocalExercise,
  type WarmupSession,
  type WarmupStep,
} from '@missa/domain';
import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import { useVisible } from '../platform/use-visible';
import { useVoiceFeedback, type VoiceFeedback } from './use-voice-feedback';

/** Toca trechos de som em seguida; devolve como parar. Cada plataforma fornece o seu. */
export interface NotePlayer {
  play(tones: readonly Tone[]): () => void;
}

export interface WarmupSessionOptions {
  readonly steps: readonly WarmupStep[];
  /** Semitons de extensão já conquistados na trilha. */
  readonly stretch?: number;
  /** Até quantos cents de desvio a nota está no lugar, com o microfone ligado. */
  readonly tolerance?: number;
  readonly voice: Voice;
  readonly tempo: VocalTempo;
  readonly player: NotePlayer;
}

/** O que fazer agora e a nota do momento, em MIDI, mesmo sem som; nula no acorde e no respiro. */
export interface GuideCue {
  readonly part: GuidePart;
  readonly note: number | null;
}

export interface WarmupSessionStep {
  readonly exercise: VocalExercise;
  /** O número do passo, a partir de 1. */
  readonly position: number;
  readonly elapsed: number;
  readonly remaining: number;
  /** Se o exercício usa a voz, e por isso tem som, voz e andamento. */
  readonly sung: boolean;
  /** Só enquanto o tempo corre num exercício cantado. */
  readonly cue: GuideCue | null;
  /** Só enquanto o tempo corre na respiração: a fase e a contagem. */
  readonly breath: BreathCue | null;
}

export interface WarmupSessionController {
  /** O passo atual; nulo quando a rotina terminou. */
  readonly step: WarmupSessionStep | null;
  readonly total: number;
  readonly running: boolean;
  readonly started: boolean;
  /** Segundos de prática até aqui, sem o que foi pulado. */
  readonly practiced: number;
  /** Exercícios feitos ao menos pela metade. */
  readonly exercises: number;
  /** Começa, pausa ou continua. */
  readonly toggle: () => void;
  readonly skip: () => void;
  /** Antes de começar ou na pausa, toca o exemplo do tom atual uma vez. */
  readonly listen: () => void;
  /** O microfone e o que se mediu na voz. */
  readonly voice: VoiceFeedback;
}

const SECOND_MS = 1000;
const REST: GuideCue = { part: 'rest', note: null };

const cueOf = ({ part, target }: GuideTone): GuideCue => ({ part, note: target });

/** Um som por vez: tocar de novo cala o anterior. */
function useOneSound(player: NotePlayer) {
  const stopCurrent = useRef<(() => void) | null>(null);
  const silence = useCallback(() => {
    stopCurrent.current?.();
    stopCurrent.current = null;
  }, []);
  const play = useCallback(
    (tones: readonly Tone[]) => {
      silence();
      stopCurrent.current = player.play(tones);
    },
    [player, silence],
  );
  return { play, silence };
}

/** O tom em que o exercício está e se ele ainda cabe no tempo do passo. */
function keyAt(choice: GuideChoice, elapsed: number, stepSeconds: number) {
  const seconds = guideSeconds(choice);
  const repetition = repetitionAt(elapsed, choice);
  return {
    repetition,
    offset: elapsed - repetition * seconds,
    fits: seconds > 0 && (repetition + 1) * seconds <= stepSeconds,
  };
}

/**
 * Caso de uso de uma rotina, de um exercício ou de uma trilha do Treino vocal (BR50), igual na web e no app: o
 * tempo, os passos e o som que guia cada tom. O som para, e com ele o tempo, quando a pessoa
 * pausa ou o app sai da vista; também para ao mudar de passo, de voz ou de andamento e ao sair.
 */
export function useWarmupSession({
  steps,
  stretch = 0,
  tolerance = WIDEST_TOLERANCE,
  voice,
  tempo,
  player,
}: WarmupSessionOptions): WarmupSessionController {
  const [{ index, elapsed, running, started, practiced, exercises }, dispatch] = useReducer(
    (current: WarmupSession, action: SessionAction) => nextSession(current, action, steps),
    undefined,
    startSession,
  );
  const [cue, setCue] = useState<GuideCue | null>(null);
  const { play, silence } = useOneSound(player);
  const visible = useVisible();

  const current = steps[index];
  const { follow, ...feedback } = useVoiceFeedback({
    steps,
    stepIndex: current ? index : null,
    tolerance,
  });
  const check = current ? voiceCheckOf(current.exercise) : null;
  const listening = check !== null && feedback.status === 'listening';
  const choice = current ? { exercise: current.exercise, voice, tempo, stretch, listening } : null;
  const key = current && choice ? keyAt(choice, elapsed, current.seconds) : null;
  const guided = running && key !== null && key.fits;
  const repetition = key?.repetition ?? 0;

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => dispatch('tick'), SECOND_MS);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!visible) dispatch('pause');
  }, [visible]);

  /** Toca o que falta do tom, avisa a tela a cada trecho e ouve a voz; devolve como parar. */
  const guide = useEffectEvent(() => {
    if (!choice || !key) return () => undefined;
    const tones = guideOf(choice, key.repetition);
    play(tonesFrom(tones, key.offset));
    let start = 0;
    const cues = tones.flatMap((tone) => {
      const end = start + tone.seconds;
      const delay = Math.max(0, start - key.offset) * SECOND_MS;
      start = end;
      return end > key.offset ? [setTimeout(() => setCue(cueOf(tone)), delay)] : [];
    });
    const stopFollowing =
      check && listening ? follow(tones, Date.now() / 1000 - key.offset, check) : () => undefined;
    return () => {
      cues.forEach(clearTimeout);
      stopFollowing();
    };
  });

  useEffect(() => {
    const stopGuiding = guided ? guide() : () => undefined;
    return () => {
      stopGuiding();
      silence();
    };
  }, [guided, index, repetition, voice, tempo, stretch, listening, silence]);

  const sung = choice !== null && guideSeconds(choice) > 0;
  const step = current
    ? {
        exercise: current.exercise,
        position: index + 1,
        elapsed,
        remaining: current.seconds - elapsed,
        sung,
        breath:
          running && current.exercise === 'breathing' ? breathAt(elapsed, current.seconds) : null,
        cue: !running || !sung ? null : guided ? cue : REST,
      }
    : null;

  return {
    step,
    total: steps.length,
    running,
    started,
    practiced,
    exercises,
    toggle: () => dispatch('toggle'),
    skip: () => dispatch('skip'),
    listen: () => {
      if (!choice || !sung || running) return;
      play(guideOf(choice, repetition).filter((tone) => tone.part === 'listen'));
    },
    voice: feedback,
  };
}
