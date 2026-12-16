import type { PushDevice, PushDeviceRegistration } from '@missa/app-core';
import type { MockApiClient } from '@missa/api-client/mock';

/** As notificações do aparelho, que respondem ao pedido de permissão como o teste mandar. */
export function fakePushDevice(answer: PushDeviceRegistration = { ok: true, token: 'token-fcm' }) {
  const device = {
    platform: 'android',
    register: jest.fn(() => Promise.resolve(answer)),
    currentToken: jest.fn(() => Promise.resolve(answer.ok ? answer.token : null)),
    onOpenEvent: jest.fn(() => () => undefined),
    openSettings: jest.fn(() => Promise.resolve()),
  } satisfies PushDevice;
  return device;
}

/**
 * O servidor simulado com o serviço de push do Android, que a demonstração não tem: guarda o
 * aparelho desta sessão.
 */
export function withAndroidPush(mock: MockApiClient) {
  const devices: Array<{ platform: string; token: string }> = [];
  const api = mock.client.notifications;
  jest.spyOn(api, 'pushConfig').mockResolvedValue({ channels: ['android'] });
  jest.spyOn(api, 'deviceActive').mockImplementation(() => Promise.resolve(devices.length > 0));
  jest.spyOn(api, 'subscribeDevice').mockImplementation((input) => {
    devices.splice(0, devices.length, input);
    return Promise.resolve();
  });
  jest.spyOn(api, 'unsubscribeDevice').mockImplementation(() => {
    devices.splice(0);
    return Promise.resolve();
  });
  return devices;
}
