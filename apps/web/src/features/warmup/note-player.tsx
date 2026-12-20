'use client';

import { createContext, use, type ReactNode } from 'react';

/** Toca notas de referência; devolve como parar. Fica atrás desta porta para os testes. */
export interface NotePlayer {
  play(notes: readonly number[], secondsPerNote: number): () => void;
}

const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Notas suaves (onda senoidal) pelo Web Audio do navegador. */
export const browserNotePlayer: NotePlayer = {
  play(notes, secondsPerNote) {
    const AudioContextClass = globalThis.AudioContext;
    if (!AudioContextClass) return () => undefined;
    const context = new AudioContextClass();
    const start = context.currentTime + 0.05;
    notes.forEach((midi, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = start + index * secondsPerNote;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequencyOf(midi);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.25, at + 0.04);
      gain.gain.linearRampToValueAtTime(0, at + secondsPerNote * 0.92);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + secondsPerNote);
    });
    return () => void context.close();
  },
};

const NotePlayerContext = createContext<NotePlayer>(browserNotePlayer);

export function NotePlayerProvider({
  player,
  children,
}: {
  player: NotePlayer;
  children: ReactNode;
}) {
  return <NotePlayerContext value={player}>{children}</NotePlayerContext>;
}

export const useNotePlayer = () => use(NotePlayerContext);
