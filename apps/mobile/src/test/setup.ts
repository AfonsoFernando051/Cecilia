// Telas usam apenas o roteador do Expo Router; a árvore de rotas é validada pelo export.
jest.mock('expo-router', () => ({ useRouter: () => require('./router-mock').router }));

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

// Esperas assíncronas toleram máquinas carregadas; as asserções não mudam.
require('@testing-library/react-native').configure({ asyncUtilTimeout: 5000 });

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

afterEach(() => {
  const { router } = require('./router-mock');
  router.push.mockClear();
  router.replace.mockClear();
  router.back.mockClear();
});
