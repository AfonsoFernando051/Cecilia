'use client';

import { noteOfMidi } from '@missa/chords';
import { useMessages } from '../platform/services';

/** O nome de uma nota por extenso, com a oitava: "Lá 2". */
export function useNoteName(): (midi: number) => string {
  const { spokenNote } = useMessages().tuner;
  return (midi) => {
    const { pitchClass, octave } = noteOfMidi(midi);
    return spokenNote(pitchClass, octave);
  };
}
