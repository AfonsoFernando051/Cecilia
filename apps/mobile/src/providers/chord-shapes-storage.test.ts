import AsyncStorage from '@react-native-async-storage/async-storage';
import { chordShapesStorage } from './chord-shapes-storage';

describe('chordShapesStorage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('starts with nothing remembered', async () => {
    await expect(chordShapesStorage.read()).resolves.toBeNull();
  });

  it('returns the shapes that were written', async () => {
    await chordShapesStorage.write({ e: 'x-7-9-9-9-7' });

    await expect(chordShapesStorage.read()).resolves.toEqual({ e: 'x-7-9-9-9-7' });
  });
});
