import { tonesWav } from '@missa/chords';
import { createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import type { NotePlayer } from '@missa/app-core';
import { createLocalId } from './create-local-id';

/** Qualidade suficiente para as notas de referência e um arquivo pequeno. */
const SAMPLE_RATE = 22_050;
/** Folga antes de soltar o tocador e apagar o arquivo, depois da última nota. */
const RELEASE_MS = 500;

/**
 * Notas de referência pelo alto-falante: o React Native não sintetiza som, então as notas viram
 * um WAV no cache, tocado pelo `expo-audio` e apagado ao terminar ou ao parar.
 */
export function createExpoNotePlayer(): NotePlayer {
  return {
    play(tones) {
      if (tones.length === 0) return () => undefined;
      const file = new File(Paths.cache, `vocal-notes-${createLocalId()}.wav`);
      file.write(tonesWav(tones, SAMPLE_RATE));
      const player = createAudioPlayer(file.uri);
      player.play();
      let stopped = false;
      const stop = () => {
        if (stopped) return;
        stopped = true;
        clearTimeout(timer);
        player.remove();
        try {
          file.delete();
        } catch {
          // O cache é do sistema: o que sobrar ele limpa.
        }
      };
      const seconds = tones.reduce((total, tone) => total + tone.seconds, 0);
      const timer = setTimeout(stop, seconds * 1000 + RELEASE_MS);
      return stop;
    },
  };
}
