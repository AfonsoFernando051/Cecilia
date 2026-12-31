import { parseChosenShapes, type ChoiceStore } from '@missa/app-core';
import type { ChosenShapes } from '@missa/chords';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@app:chord-shapes:v1';

/** A forma escolhida para cada acorde, neste aparelho; fica depois de sair da conta (BR86). */
export const chordShapesStorage: ChoiceStore<ChosenShapes> = {
  read: async () => parseChosenShapes(await AsyncStorage.getItem(KEY)),
  write: (shapes) => AsyncStorage.setItem(KEY, JSON.stringify(shapes)),
};
