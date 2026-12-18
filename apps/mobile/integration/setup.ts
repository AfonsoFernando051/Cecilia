/** Só o que pertence ao aparelho é simulado; rede, rotas e telas são as de verdade. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-audio', () => require('../src/test/expo-audio-mock'));
jest.mock('expo-secure-store', () => require('../src/test/secure-store-mock'));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-sqlite', () => require('../src/test/sqlite-mock'));
jest.mock('expo-network', () => require('../src/test/network-mock'));
// As notificações dos avisos (ADR-044): permissão, token e toques do aparelho em memória.
jest.mock('expo-notifications', () => require('../src/test/expo-notifications-mock'));
jest.mock('react-native-nitro-google-signin', () => require('../src/test/google-signin-mock'));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

require('@testing-library/react-native').configure({ asyncUtilTimeout: 10000 });

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'missa-device-'));
  require('../src/test/sqlite-mock').useDatabaseDirectory(directory);
  require('../src/test/secure-store-mock').items.clear();
});

afterEach(() => {
  require('../src/test/sqlite-mock').closeDatabases();
  rmSync(directory, { recursive: true });
});
