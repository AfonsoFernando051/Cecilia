import Constants from 'expo-constants';
import { isStoreBuild } from './store-build';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: null } }));

const constants = Constants as unknown as { expoConfig: { extra?: object } | null };

describe('isStoreBuild (BR83)', () => {
  it('is what the build of the store recorded in the app', () => {
    constants.expoConfig = { extra: { storeBuild: true } };
    expect(isStoreBuild()).toBe(true);
  });

  it.each([null, {}, { extra: {} }, { extra: { storeBuild: false } }])(
    'is false in any other build: %j',
    (expoConfig) => {
      constants.expoConfig = expoConfig;
      expect(isStoreBuild()).toBe(false);
    },
  );
});
