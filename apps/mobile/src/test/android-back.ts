import { act } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

type Listener = Parameters<typeof BackHandler.addEventListener>[1];

/** O botão voltar do Android: o último a se inscrever responde primeiro. */
export function fakeAndroidBack() {
  let listeners: Listener[] = [];
  const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: () => (listeners = listeners.filter((each) => each !== listener)) };
  });
  return {
    /** `true` quando uma tela tratou o botão; `false` deixa-o com o sistema. */
    press: async () => {
      let handled = false;
      await act(async () => {
        handled = [...listeners]
          .reverse()
          .some((listener) => listener({} as Parameters<Listener>[0]) === true);
      });
      return handled;
    },
    restore: () => spy.mockRestore(),
  };
}
