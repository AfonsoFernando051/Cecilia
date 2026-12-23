import type { MetronomePlayer } from '@missa/app-core';
import { clicksWav } from '@missa/chords';
import { createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { createLocalId } from './create-local-id';

/** Qualidade suficiente para os estalos e um arquivo pequeno (2,6 MB por minuto). */
const SAMPLE_RATE = 22_050;
/** Um minuto de compassos: a virada do arquivo, onde o sistema pode falhar, fica rara. */
const TRACK_SECONDS = 60;

/**
 * O metrônomo pelo alto-falante (BR55): os compassos viram um WAV no cache, que o aparelho
 * repete. Assim quem marca o tempo é o som, não o JavaScript.
 */
export function createExpoMetronomePlayer(): MetronomePlayer {
  return {
    start(pulse) {
      const startedAt = Date.now();
      let file: File | undefined;
      let player: ReturnType<typeof createAudioPlayer> | undefined;
      const stop = () => {
        try {
          player?.pause();
          player?.remove();
        } catch {
          // O sistema já pode ter liberado o tocador.
        }
        player = undefined;
        try {
          file?.delete();
        } catch {
          // O cache é do sistema: o que sobrar ele limpa.
        }
        file = undefined;
      };

      try {
        file = new File(Paths.cache, `metronome-${createLocalId()}.wav`);
        file.write(clicksWav(pulse, SAMPLE_RATE, TRACK_SECONDS));
        player = createAudioPlayer(file.uri);
        player.loop = true;
        player.play();
      } catch {
        // Sem armazenamento ou áudio, a batida continua na tela.
        stop();
      }
      return {
        position: () => player?.currentTime ?? (Date.now() - startedAt) / 1000,
        stop,
      };
    },
  };
}
