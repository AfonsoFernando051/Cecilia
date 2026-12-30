import { act } from '@testing-library/react-native';
import { Keyboard, type KeyboardEvent } from 'react-native';

/** O teclado do aparelho, que ocupa a tela de `top` para baixo. */
export function fakeKeyboard() {
  const listeners = new Map<string, Set<(event: KeyboardEvent) => void>>();
  const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    const of = listeners.get(name) ?? new Set();
    listeners.set(name, of.add(listener));
    return { remove: () => of.delete(listener) } as ReturnType<typeof Keyboard.addListener>;
  });
  return {
    open: (top: number) =>
      act(async () => {
        const endCoordinates = { screenX: 0, screenY: top, width: 400, height: 800 - top };
        const event = { duration: 0, easing: 'keyboard', endCoordinates } as KeyboardEvent;
        listeners.get('keyboardWillShow')?.forEach((listener) => listener(event));
      }),
    close: () =>
      act(async () => {
        listeners.get('keyboardWillHide')?.forEach((listener) => listener({} as KeyboardEvent));
      }),
    restore: () => spy.mockRestore(),
  };
}
