'use client';

import { tonesFrom, type Tone } from '@missa/chords';
import {
  guideOf,
  guideSeconds,
  nextSession,
  repetitionAt,
  startSession,
  stepsOf,
  type GuideChoice,
  type GuidePart,
  type GuideTone,
  type SessionAction,
  type VocalTempo,
  type VoiceRange,
  type WarmupExercise,
  type WarmupRoutine,
  type WarmupSession,
} from '@missa/domain';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { useVisible } from '../platform/use-visible';

/** Toca trechos de som em seguida; devolve como parar. Cada plataforma fornece o seu. */
export interface NotePlayer {
  play(tones: readonly Tone[]): () => void;
}

export interface WarmupSessionOptions {
  readonly id: WarmupRoutine | WarmupExercise;
  readonly voice: VoiceRange;
  readonly tempo: VocalTempo;
  readonly player: NotePlayer;
}

/** O que fazer agora e a nota do momento, em MIDI; nula no acorde e no respiro. */
export interface GuideCue {
  readonly part: GuidePart;
  readonly note: number | null;
}

export interface WarmupSessionStep {
  readonly exercise: WarmupExercise;
  /** O número do passo, a partir de 1. */
  readonly position: number;
  readonly elapsed: number;
  readonly remaining: number;
  /** Se o exercício usa a voz, e por isso tem som, voz e andamento. */
  readonly sung: boolean;
  /** Só enquanto o tempo corre num exercício cantado. */
  readonly cue: GuideCue | null;
}

export interface WarmupSessionController {
  /** O passo atual; nulo quando a rotina terminou. */
  readonly step: WarmupSessionStep | null;
  readonly total: number;
  readonly running: boolean;
  readonly started: boolean;
  /** Começa, pausa ou continua. */
  readonly toggle: () => void;
  readonly skip: () => void;
  /** Antes de começar ou na pausa, toca o exemplo do tom atual uma vez. */
  readonly listen: () => void;
}

const SECOND_MS = 1000;
const REST: GuideCue = { part: 'rest', note: null };

/** O acorde dá o tom, mas não é a nota a cantar. */
const cueOf = ({ part, notes }: GuideTone): GuideCue => ({
  part,
  note: notes.length === 1 ? (notes[0] ?? null) : null,
});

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
 * Caso de uso de uma rotina ou de um exercício do Treino vocal (BR50), igual na web e no app: o
 * tempo, os passos e o som que guia cada tom. O som para, e com ele o tempo, quando a pessoa
 * pausa ou o app sai da vista; também para ao mudar de passo, de voz ou de andamento e ao sair.
 */
export function useWarmupSession({
  id,
  voice,
  tempo,
  player,
}: WarmupSessionOptions): WarmupSessionController {
  const steps = useMemo(() => stepsOf(id), [id]);
  const [{ index, elapsed, running, started }, dispatch] = useReducer(
    (current: WarmupSession, action: SessionAction) => nextSession(current, action, steps),
    undefined,
    startSession,
  );
  const [cue, setCue] = useState<GuideCue | null>(null);
  const { play, silence } = useOneSound(player);
  const visible = useVisible();

  const current = steps[index];
  const choice = current ? { exercise: current.exercise, voice, tempo } : null;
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

  /** Toca o que falta do tom e avisa a tela a cada trecho; devolve os avisos marcados. */
  const guide = useEffectEvent(() => {
    if (!choice || !key) return [];
    const tones = guideOf(choice, key.repetition);
    play(tonesFrom(tones, key.offset));
    let start = 0;
    return tones.flatMap((tone) => {
      const end = start + tone.seconds;
      const delay = Math.max(0, start - key.offset) * SECOND_MS;
      start = end;
      return end > key.offset ? [setTimeout(() => setCue(cueOf(tone)), delay)] : [];
    });
  });

  useEffect(() => {
    const cues = guided ? guide() : [];
    return () => {
      cues.forEach(clearTimeout);
      silence();
    };
  }, [guided, index, repetition, voice, tempo, silence]);

  const sung = choice !== null && guideSeconds(choice) > 0;
  const step = current
    ? {
        exercise: current.exercise,
        position: index + 1,
        elapsed,
        remaining: current.seconds - elapsed,
        sung,
        cue: !running || !sung ? null : guided ? cue : REST,
      }
    : null;

  return {
    step,
    total: steps.length,
    running,
    started,
    toggle: () => dispatch('toggle'),
    skip: () => dispatch('skip'),
    listen: () => {
      if (!choice || !sung || running) return;
      play(guideOf(choice, repetition).filter((tone) => tone.part === 'listen'));
    },
  };
}
