import { QueryClient } from '@tanstack/react-query';
import type { EffectCallback } from 'react';

// Telas usam apenas o roteador do Expo Router; a árvore de rotas é validada pelo export.
jest.mock('expo-router', () => ({
  usePathname: () => '/',
  // Só o roteador de verdade segura a saída; quem a testa usa `jest.unmock`.
  usePreventRemove: () => () => undefined,
  useRouter: () => require('./router-mock').router,
  // A tela testada é a que está à vista.
  useFocusEffect: (effect: EffectCallback) => require('react').useEffect(effect, [effect]),
}));

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.mock('expo-secure-store', () => require('./secure-store-mock'));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// O aparelho de teste está sempre em rede; os testes sem rede trocam este módulo.
jest.mock('expo-network', () => require('./network-mock'));

jest.mock('react-native-nitro-google-signin', () => require('./google-signin-mock'));

// O microfone do afinador: permissão e captura em memória, sem módulo nativo.
jest.mock('expo-audio', () => require('./expo-audio-mock'));

// As notificações dos avisos (ADR-044): permissão, token e toques em memória.
jest.mock('expo-notifications', () => require('./expo-notifications-mock'));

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
  require('./network-mock').network.state = { isConnected: true, isInternetReachable: true };
  const { google } = require('./google-signin-mock');
  Object.values<jest.Mock>(google).forEach((call) => call.mockClear());
  require('./expo-audio-mock').resetAudioDevice();
  require('./expo-notifications-mock').resetNotificationsDevice();
  const { AppState } = require('react-native');
  AppState.currentState = 'active';
  AppState.addEventListener.mockImplementation(() => ({ remove: jest.fn() }));
});

// O unmount remove os observadores, mas mantém os timers de expiração por cinco minutos.
// Cada árvore de teste possui seu próprio cliente. Liberar os dados ao desmontá-la.
const unmount = QueryClient.prototype.unmount;
// Algumas suítes chamam restoreAllMocks antes do cleanup da árvore.
QueryClient.prototype.unmount = function () {
  unmount.call(this);
  this.clear();
};

afterAll(() => {
  QueryClient.prototype.unmount = unmount;
});
