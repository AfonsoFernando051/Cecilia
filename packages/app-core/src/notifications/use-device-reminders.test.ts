import {
  ApiError,
  type DeviceSubscription,
  type NotificationsApi,
  type PushConfig,
} from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PushDevice, PushDeviceRegistration } from '../platform/services';
import { renderCoreHook } from '../test/render-core-hook';
import { useDeviceReminders } from './use-device-reminders';

const phone: DeviceSubscription = { platform: 'android', token: 'token-fcm' };
const browser: DeviceSubscription = {
  platform: 'web',
  endpoint: 'https://push.example.test/inscricao',
  keys: { p256dh: 'ponto', auth: 'segredo' },
};
const ANDROID_ONLY: PushConfig = { channels: ['android'], webPushPublicKey: null };
const WITH_BROWSERS: PushConfig = { channels: ['android'], webPushPublicKey: 'chave-vapid' };

/** O aparelho: responde ao pedido de permissão como o teste mandar. */
function fakeDevice(answer: PushDeviceRegistration = { ok: true, subscription: phone }) {
  const asked: PushConfig[] = [];
  const device: PushDevice = {
    platform: 'android',
    register: (config) => {
      asked.push(config);
      return Promise.resolve(answer);
    },
    currentSubscription: () => Promise.resolve(answer.ok ? answer.subscription : null),
    onOpenEvent: () => () => undefined,
    openSettings: () => Promise.resolve(),
  };
  return { device, asked };
}

/** O navegador, que diz de antemão quando não dá para ativar. */
const fakeBrowser = (refusal: ReturnType<NonNullable<PushDevice['refusal']>> = null) => {
  const { device, asked } = fakeDevice({ ok: true, subscription: browser });
  return { device: { ...device, platform: 'web', refusal: () => refusal } as const, asked };
};

/** O servidor com o canal do Android, que a demonstração não tem. */
function serverWithPush(mock: MockApiClient, config: PushConfig) {
  const devices: DeviceSubscription[] = [];
  const expired = { value: false };
  let refuse: ApiError | null = null;
  const notifications: NotificationsApi = {
    ...mock.client.notifications,
    pushConfig: () => Promise.resolve(config),
    deviceStatus: () =>
      Promise.resolve({ active: devices.length > 0 && !expired.value, expired: expired.value }),
    subscribeDevice: (input) => {
      if (refuse) return Promise.reject(refuse);
      devices.splice(0, devices.length, input);
      return Promise.resolve();
    },
    unsubscribeDevice: () => {
      if (refuse) return Promise.reject(refuse);
      devices.splice(0);
      return Promise.resolve();
    },
  };
  return {
    api: { ...mock.client, notifications },
    devices,
    expired,
    refuseNext: (error: ApiError) => {
      refuse = error;
    },
  };
}

async function open({
  device = fakeDevice().device,
  config = ANDROID_ONLY,
  before,
}: {
  /** `null`: a plataforma não tem notificações. */
  device?: PushDevice | null;
  config?: PushConfig;
  before?: (server: ReturnType<typeof serverWithPush>) => void;
} = {}) {
  let server: ReturnType<typeof serverWithPush> | undefined;
  const rendered = await renderCoreHook(useDeviceReminders, {
    setup: (mock) => {
      server = serverWithPush(mock, config);
      before?.(server);
    },
    services: {
      pushDevice: device ?? undefined,
      get api() {
        if (!server) throw new Error('servidor ausente');
        return server.api;
      },
    },
  });
  await waitFor(() => expect(rendered.result.current.state).not.toBe('loading'));
  if (!server) throw new Error('servidor ausente');
  return { ...rendered, server };
}

describe('useDeviceReminders (BR45)', () => {
  it('starts off in a new session and asks for nothing on its own', async () => {
    const { device, asked } = fakeDevice();

    const { result } = await open({ device });

    expect(result.current.state).toBe('off');
    expect(asked).toEqual([]);
  });

  it('asks for the permission on the tap and activates with the token of the device', async () => {
    const { device, asked } = fakeDevice();
    const { result, server } = await open({ device });

    await act(() => result.current.activate());

    expect(asked).toEqual([ANDROID_ONLY]);
    expect(server.devices).toEqual([phone]);
    expect(result.current.state).toBe('on');
    expect(result.current.notice).toBeNull();
  });

  it('shows as off, to turn on again, a device whose address the push service dropped', async () => {
    const { result } = await open({
      before: (server) => {
        server.devices.push(phone);
        server.expired.value = true;
      },
    });

    expect(result.current.state).toBe('off');
  });

  it('makes the browser forget the subscription after the server turned it off', async () => {
    const forgotten: number[] = [];
    const { device } = fakeBrowser();
    const { result, server } = await open({
      device: {
        ...device,
        forget: () => {
          forgotten.push(server.devices.length);
          return Promise.reject(new Error('o navegador falhou'));
        },
      },
      config: WITH_BROWSERS,
      before: ({ devices }) => devices.push(browser),
    });

    await act(() => result.current.deactivate());

    expect(forgotten).toEqual([0]);
    expect(result.current.state).toBe('off');
    expect(result.current.notice).toBeNull();
  });

  it('turns off without waiting for a browser that never answers', async () => {
    const { device } = fakeBrowser();
    const { result } = await open({
      device: { ...device, forget: () => new Promise<void>(() => undefined) },
      config: WITH_BROWSERS,
      before: ({ devices }) => devices.push(browser),
    });

    act(() => void result.current.deactivate());

    await waitFor(() => expect(result.current.state).toBe('off'));
    await waitFor(() => expect(result.current.pending).toBe(false));
  });

  it('shows a device already active in this session', async () => {
    const { result } = await open({
      before: (server) => server.devices.push(phone),
    });

    expect(result.current.state).toBe('on');
  });

  it('turns the device off', async () => {
    const { result, server } = await open();
    await act(() => result.current.activate());

    await act(() => result.current.deactivate());

    expect(server.devices).toEqual([]);
    expect(result.current.state).toBe('off');
  });

  it('explains a refused permission and stays off, so the person can try again', async () => {
    const { device } = fakeDevice({ ok: false, failure: 'denied' });
    const { result, server } = await open({ device });

    await act(() => result.current.activate());

    expect(server.devices).toEqual([]);
    expect(result.current.state).toBe('off');
    expect(result.current.notice).toBe(
      'Sem a permissão de notificações, os avisos não chegam. Você pode tentar de novo.',
    );
    expect(result.current.openSettings).toBeNull();
  });

  it('offers the settings of the device when the system no longer asks', async () => {
    const { device } = fakeDevice({ ok: false, failure: 'blocked' });
    const { result } = await open({ device });

    await act(() => result.current.activate());

    expect(result.current.notice).toMatch(/bloqueadas/);
    expect(result.current.openSettings).toBe(device.openSettings);
  });

  it('is unavailable without notifications on the platform', async () => {
    const { result } = await open({ device: null });

    expect(result.current.state).toBe('unavailable');
  });

  it('is unavailable when the server has no push service for this device', async () => {
    const { device, asked } = fakeDevice();
    const { result } = await open({
      device,
      config: { channels: [], webPushPublicKey: 'chave-vapid' },
    });

    expect(result.current.state).toBe('unavailable');
    await act(() => result.current.activate());
    expect(asked).toEqual([]);
  });

  it('explains when the server refuses the device and stays off', async () => {
    const { result, server } = await open();
    server.refuseNext(new ApiError('network'));

    await act(() => result.current.activate());

    expect(result.current.state).toBe('off');
    expect(result.current.notice).toBe(
      'Não foi possível mudar os avisos neste aparelho. Tente de novo.',
    );
  });

  it('becomes unavailable when the server lost its push service in between', async () => {
    const { result, server } = await open();
    server.refuseNext(new ApiError('server', 'push-unavailable'));

    await act(() => result.current.activate());

    expect(result.current.notice).toBe('Os avisos por notificação ainda não estão disponíveis.');
  });

  it('keeps the device on and explains when turning it off fails', async () => {
    const { result, server } = await open();
    await act(() => result.current.activate());
    server.refuseNext(new ApiError('network'));

    await act(() => result.current.deactivate());

    expect(result.current.state).toBe('on');
    expect(result.current.notice).toMatch(/Não foi possível mudar/);
  });

  it('activates a browser with the key of the server', async () => {
    const { device, asked } = fakeBrowser();
    const { result, server } = await open({ device, config: WITH_BROWSERS });

    await act(() => result.current.activate());

    expect(asked).toEqual([WITH_BROWSERS]);
    expect(server.devices).toEqual([browser]);
    expect(result.current.state).toBe('on');
  });

  it('is unavailable in a browser when the server does not send to browsers', async () => {
    const { result } = await open({ device: fakeBrowser().device });

    expect(result.current.state).toBe('unavailable');
  });

  it('says from the start that the browser cannot receive reminders', async () => {
    const { device } = fakeBrowser('unsupported');
    const { result } = await open({ device, config: WITH_BROWSERS });

    expect(result.current.state).toBe('unsupported');
  });

  it('explains from the start how to unblock the browser, and still lets the person try', async () => {
    const { device, asked } = fakeBrowser('blocked');
    const { result } = await open({ device, config: WITH_BROWSERS });

    expect(result.current.state).toBe('off');
    expect(result.current.hint).toMatch(/bloqueadas neste navegador/);
    expect(result.current.notice).toBeNull();
    expect(result.current.openSettings).toBeNull();

    await act(() => result.current.activate());
    expect(asked).toEqual([WITH_BROWSERS]);
  });

  it('explains when the push service of the browser fails this time', async () => {
    const { device } = fakeDevice({ ok: false, failure: 'failed' });
    const { result, server } = await open({ device });

    await act(() => result.current.activate());

    expect(server.devices).toEqual([]);
    expect(result.current.notice).toMatch(/Não foi possível mudar/);
  });
});
