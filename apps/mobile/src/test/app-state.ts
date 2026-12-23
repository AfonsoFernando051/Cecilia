import { act } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * O `AppState` do aparelho nos testes: o teste muda o estado e o sistema avisa quem ouve. O
 * `setup` volta ao primeiro plano depois de cada teste.
 */
export function appStateOf(initial: AppStateStatus) {
  const listeners = new Set<(state: AppStateStatus) => void>();
  const remove = jest.fn();
  AppState.currentState = initial;
  jest.mocked(AppState.addEventListener).mockImplementation((_type, listener) => {
    const handler = listener as (state: AppStateStatus) => void;
    listeners.add(handler);
    return {
      remove: () => {
        remove();
        listeners.delete(handler);
      },
    };
  });
  const goTo = (state: AppStateStatus) => {
    AppState.currentState = state;
    [...listeners].forEach((listener) => listener(state));
  };
  return {
    remove,
    goTo,
    /** A mudança dentro do `act`, para as telas redesenharem. */
    moveTo: (state: AppStateStatus) => act(async () => goTo(state)),
  };
}
