'use client';

import {
  exerciseNotes,
  nextSession,
  REFERENCE_NOTE_SECONDS,
  repetitionAt,
  startSession,
  stepsOf,
  type SessionAction,
  type VoiceRange,
  type WarmupExercise,
  type WarmupRoutine,
  type WarmupSession,
} from '@missa/domain';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';

/** Toca notas de referência; devolve como parar. Cada plataforma fornece o seu. */
export interface NotePlayer {
  play(notes: readonly number[], secondsPerNote: number): () => void;
}

export interface WarmupSessionOptions {
  readonly id: WarmupRoutine | WarmupExercise;
  readonly voice: VoiceRange;
  readonly player: NotePlayer;
}

export interface WarmupSessionStep {
  readonly exercise: WarmupExercise;
  /** O número do passo, a partir de 1. */
  readonly position: number;
  readonly elapsed: number;
  readonly remaining: number;
  /** As notas da repetição atual, em MIDI; vazio quando o exercício não usa a voz. */
  readonly notes: readonly number[];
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
  /** Toca as notas da repetição atual, no lugar das que estiverem tocando. */
  readonly listen: () => void;
}

const SECOND_MS = 1000;

/** Um som por vez: tocar de novo cala o anterior. */
function useOneSound(player: NotePlayer) {
  const stopCurrent = useRef<(() => void) | null>(null);
  const silence = useCallback(() => {
    stopCurrent.current?.();
    stopCurrent.current = null;
  }, []);
  const play = useCallback(
    (notes: readonly number[]) => {
      silence();
      stopCurrent.current = player.play(notes, REFERENCE_NOTE_SECONDS);
    },
    [player, silence],
  );
  return { play, silence };
}

/**
 * Caso de uso de uma rotina ou de um exercício do Treino vocal (BR50): o tempo, os passos e as
 * notas de referência, iguais na web e no app. As notas param ao pausar, ao mudar de passo ou de
 * voz e ao sair da tela.
 */
export function useWarmupSession({
  id,
  voice,
  player,
}: WarmupSessionOptions): WarmupSessionController {
  const steps = useMemo(() => stepsOf(id), [id]);
  const [session, dispatch] = useReducer(
    (current: WarmupSession, action: SessionAction) => nextSession(current, action, steps),
    undefined,
    startSession,
  );
  const { play, silence } = useOneSound(player);
  const { index, elapsed, running, started } = session;

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => dispatch('tick'), SECOND_MS);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => silence, [silence, index, running, voice]);

  const current = steps[index];
  const step = current
    ? {
        exercise: current.exercise,
        position: index + 1,
        elapsed,
        remaining: current.seconds - elapsed,
        notes: exerciseNotes(current.exercise, voice, repetitionAt(elapsed)),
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
      if (step && step.notes.length > 0) play(step.notes);
    },
  };
}
