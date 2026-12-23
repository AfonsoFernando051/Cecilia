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
      let file: File | undefined;
      let player: ReturnType<typeof createAudioPlayer> | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let stopped = false;
      const stop = () => {
        if (stopped) return;
        stopped = true;
        clearTimeout(timer);
        try {
          // No Android, remove() só tira o tocador do registro do Expo.
          try {
            player?.pause();
          } finally {
            player?.remove();
          }
        } catch {
          // Mesmo que o sistema já tenha liberado o tocador, remova o WAV.
        }
        try {
          file?.delete();
        } catch {
          // O cache é do sistema: o que sobrar ele limpa.
        }
      };

      const bytes = tonesWav(tones, SAMPLE_RATE);
      try {
        file = new File(Paths.cache, `vocal-notes-${createLocalId()}.wav`);
        file.write(bytes);
        player = createAudioPlayer(file.uri);
        player.play();
        const seconds = tones.reduce((total, tone) => total + tone.seconds, 0);
        timer = setTimeout(stop, seconds * 1000 + RELEASE_MS);
      } catch {
        // Sem armazenamento ou áudio, o exercício visual continua.
        stop();
      }
      return stop;
    },
  };
}
