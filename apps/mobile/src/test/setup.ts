// Telas usam apenas o roteador do Expo Router; a árvore de rotas é validada pelo export.
jest.mock('expo-router', () => ({ useRouter: () => require('./router-mock').router }));

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.mock('expo-secure-store', () => require('./secure-store-mock'));

// Esperas assíncronas toleram máquinas carregadas; as asserções não mudam.
require('@testing-library/react-native').configure({ asyncUtilTimeout: 5000 });

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

afterEach(() => {
  const secureStore = require('./secure-store-mock');
  secureStore.items.clear();
  secureStore.writes.length = 0;
  const { router } = require('./router-mock');
  router.push.mockClear();
  router.replace.mockClear();
  router.back.mockClear();
});
