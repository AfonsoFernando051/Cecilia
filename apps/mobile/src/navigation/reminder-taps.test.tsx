import type { DeviceSubscription } from '@missa/api-client';
import { act, waitFor } from '@testing-library/react-native';
import { fakePushDevice, withAndroidPush } from '../test/fake-push-device';
import { renderApp } from '../test/render-app';
import { router } from '../test/router-mock';
import { ReminderTaps } from './reminder-taps';

/** O ouvinte que a tela deu ao aparelho, para o teste tocar no aviso. */
function listenerOf(device: ReturnType<typeof fakePushDevice>) {
  const call = device.onOpenEvent.mock.calls.at(-1) as unknown as
    [(eventId: string) => void] | undefined;
  if (!call) throw new Error('ninguém ouve os toques');
  return call[0];
}

describe('ReminderTaps (BR45)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens the screen of the event of the reminder tapped, which checks access as always', async () => {
    const device = fakePushDevice();
    await renderApp(<ReminderTaps />, { pushDevice: device });
    await waitFor(() => expect(device.onOpenEvent).toHaveBeenCalled());

    await act(() => listenerOf(device)('evento-1'));

    expect(router.push).toHaveBeenCalledWith('/events/evento-1');
  });

  it('stops listening when it leaves the screen', async () => {
    const stop = jest.fn();
    const device = fakePushDevice();
    device.onOpenEvent.mockReturnValue(stop);
    const { unmount } = await renderApp(<ReminderTaps />, { pushDevice: device });
    await waitFor(() => expect(device.onOpenEvent).toHaveBeenCalled());

    await unmount();

    expect(stop).toHaveBeenCalled();
  });

  it('renews the device active in this session when the app opens', async () => {
    const device = fakePushDevice();
    let devices: DeviceSubscription[] = [];
    await renderApp(<ReminderTaps />, {
      pushDevice: device,
      setup: async (mock) => {
        devices = withAndroidPush(mock);
        devices.push({ platform: 'android', token: 'token-antigo' });
      },
    });

    await waitFor(() => expect(devices).toEqual([{ platform: 'android', token: 'token-fcm' }]));
    expect(device.register).not.toHaveBeenCalled();
  });
});
