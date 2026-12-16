import { ApiError, type NotificationsApi, type PushPlatform } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PushDevice, PushDeviceRegistration } from '../platform/services';
import { renderCoreHook } from '../test/render-core-hook';
import { useDeviceReminders } from './use-device-reminders';

/** O aparelho: responde ao pedido de permissão como o teste mandar. */
function fakeDevice(answer: PushDeviceRegistration = { ok: true, token: 'token-fcm' }) {
  const asked: string[] = [];
  const device: PushDevice = {
    platform: 'android',
    register: () => {
      asked.push('permission');
      return Promise.resolve(answer);
    },
    currentToken: () => Promise.resolve(answer.ok ? answer.token : null),
    onOpenEvent: () => () => undefined,
    openSettings: () => Promise.resolve(),
  };
  return { device, asked };
}

/** O servidor com o canal do Android, que a demonstração não tem. */
function serverWithPush(
  mock: MockApiClient,
  { channels = ['android'] }: { channels?: readonly PushPlatform[] } = {},
) {
  const devices: Array<{ platform: PushPlatform; token: string }> = [];
  let refuse: ApiError | null = null;
  const notifications: NotificationsApi = {
    ...mock.client.notifications,
    pushConfig: () => Promise.resolve({ channels }),
    deviceActive: () => Promise.resolve(devices.length > 0),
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
    refuseNext: (error: ApiError) => {
      refuse = error;
    },
  };
}

async function open({
  device = fakeDevice().device,
  channels,
  before,
}: {
  /** `null`: a plataforma não tem notificações. */
  device?: PushDevice | null;
  channels?: readonly PushPlatform[];
  before?: (server: ReturnType<typeof serverWithPush>) => void;
} = {}) {
  let server: ReturnType<typeof serverWithPush> | undefined;
  const rendered = await renderCoreHook(useDeviceReminders, {
    setup: (mock) => {
      server = serverWithPush(mock, channels ? { channels } : {});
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

    expect(asked).toEqual(['permission']);
    expect(server.devices).toEqual([{ platform: 'android', token: 'token-fcm' }]);
    expect(result.current.state).toBe('on');
    expect(result.current.notice).toBeNull();
  });

  it('shows a device already active in this session', async () => {
    const { result } = await open({
      before: (server) => server.devices.push({ platform: 'android', token: 'token-fcm' }),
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
    const { result } = await open({ device, channels: [] });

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
});
