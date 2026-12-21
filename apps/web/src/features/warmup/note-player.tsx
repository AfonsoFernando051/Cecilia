'use client';

import type { NotePlayer } from '@missa/app-core';
import { synthesizeTones } from '@missa/chords';
import { createContext, use, type ReactNode } from 'react';

const silent = () => undefined;

/**
 * As notas de referência pelo Web Audio. O contexto nasce no primeiro som, dentro do toque da
 * pessoa, e serve a todos: o Safari não liberaria um contexto novo a cada tom, sem toque.
 */
export function createBrowserNotePlayer(): NotePlayer {
  let context: AudioContext | null = null;
  return {
    play(tones) {
      const AudioContextClass = globalThis.AudioContext as typeof AudioContext | undefined;
      if (!AudioContextClass || tones.length === 0) return silent;
      try {
        context ??= new AudioContextClass();
      } catch {
        // O dispositivo pode estar indisponível. Outra tentativa poderá abrir o contexto.
        return silent;
      }
      // Um navegador que recusa o som deixa o exercício seguir em silêncio.
      context.resume().catch(silent);
      const samples = synthesizeTones(tones, context.sampleRate);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
      return () => source.stop();
    },
  };
}

const NotePlayerContext = createContext<NotePlayer>(createBrowserNotePlayer());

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
