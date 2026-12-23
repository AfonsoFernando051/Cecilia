import { appStateOf as device } from '../test/app-state';
import { createAppStateVisibility } from './app-state-visibility';

function deferred<T>() {
  let settle: (value: T) => void = () => {};
  let fail: (error: unknown) => void = () => {};
  const promise = new Promise<T>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  return { promise, settle, fail };
}

describe('createAppStateVisibility', () => {
  it('sees the app in the foreground', () => {
    device('active');

    expect(createAppStateVisibility().visibility.isVisible()).toBe(true);
  });

  it('stops seeing the app in the background, where the tuner must not listen (BR26)', () => {
    device('background');

    expect(createAppStateVisibility().visibility.isVisible()).toBe(false);
  });

  it('still sees the app while iOS covers it for a moment, as with the control center', () => {
    device('inactive');

    expect(createAppStateVisibility().visibility.isVisible()).toBe(true);
  });

  it('tells each change and stops listening when asked', () => {
    const phone = device('active');
    const { visibility } = createAppStateVisibility();
    const listener = jest.fn();

    const stop = visibility.subscribe(listener);
    phone.goTo('background');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(visibility.isVisible()).toBe(false);
    stop();
    expect(phone.remove).toHaveBeenCalled();
    phone.goTo('active');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps seeing the app while the system asks for the microphone over it', async () => {
    // O diálogo de permissão do Android é outra Activity, e o AppState o vê como segundo plano.
    const phone = device('active');
    const { visibility, whileSystemAsks } = createAppStateVisibility();
    const listener = jest.fn();
    visibility.subscribe(listener);
    const answer = deferred<string>();

    const asked = whileSystemAsks(() => answer.promise);
    phone.goTo('background');

    expect(visibility.isVisible()).toBe(true);
    answer.settle('granted');
    await expect(asked).resolves.toBe('granted');
    expect(visibility.isVisible()).toBe(true);
    phone.goTo('active');
    expect(visibility.isVisible()).toBe(true);
    phone.goTo('background');
    expect(visibility.isVisible()).toBe(false);
  });

  it('follows the app again right after a dialog it came back from', async () => {
    const phone = device('active');
    const { visibility, whileSystemAsks } = createAppStateVisibility();
    const answer = deferred<string>();
    const asked = whileSystemAsks(() => answer.promise);
    phone.goTo('background');
    phone.goTo('active');

    answer.settle('denied');
    await asked;
    phone.goTo('background');

    expect(visibility.isVisible()).toBe(false);
  });

  it('follows the app again even when no one listened while it came back', async () => {
    const phone = device('active');
    const { visibility, whileSystemAsks } = createAppStateVisibility();
    const answer = deferred<string>();
    const asked = whileSystemAsks(() => answer.promise);
    phone.goTo('background');
    answer.settle('denied');
    await asked;

    // A tela do afinador já tinha fechado: ninguém lia a visibilidade quando o app voltou.
    phone.goTo('active');
    phone.goTo('background');

    expect(visibility.isVisible()).toBe(false);
  });

  it('lets go of the dialog when asking fails', async () => {
    const phone = device('active');
    const { visibility, whileSystemAsks } = createAppStateVisibility();
    const answer = deferred<string>();
    const asked = whileSystemAsks(() => answer.promise);

    answer.fail(new Error('native failure'));
    await expect(asked).rejects.toThrow('native failure');
    phone.goTo('background');

    expect(visibility.isVisible()).toBe(false);
  });
});
