import type { DeviceSubscription, NotificationsApi, PushConfig } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PushDevice } from '../platform/services';
import { renderCoreHook } from '../test/render-core-hook';
import { useDeviceReminderRenewal } from './use-device-reminder-renewal';

const config: PushConfig = { channels: ['android'], webPushPublicKey: 'chave-vapid' };
const renewed: DeviceSubscription = { platform: 'android', token: 'token-novo' };

function setUp({
  active,
  subscription,
  signedIn = true,
  channels = ['android'],
}: {
  active: boolean;
  /** `Error`: o sistema não deu o endereço desta vez. */
  subscription: DeviceSubscription | null | Error;
  signedIn?: boolean;
  channels?: PushConfig['channels'];
}) {
  const calls: string[] = [];
  const subscribed: DeviceSubscription[] = [];
  const askedWith: PushConfig[] = [];
  const device: PushDevice = {
    platform: 'android',
    register: () => Promise.reject(new Error('a renovação nunca pede a permissão')),
    currentSubscription: (given) => {
      calls.push('currentSubscription');
      askedWith.push(given);
      return subscription instanceof Error
        ? Promise.reject(subscription)
        : Promise.resolve(subscription);
    },
    onOpenEvent: () => () => undefined,
  };
  let api: MockApiClient['client'] | undefined;
  const services = {
    pushDevice: device,
    get api() {
      if (!api) throw new Error('servidor ausente');
      return api;
    },
  };
  const setup = (mock: MockApiClient) => {
    const notifications: NotificationsApi = {
      ...mock.client.notifications,
      pushConfig: () => Promise.resolve({ ...config, channels }),
      deviceActive: () => {
        calls.push('deviceActive');
        return Promise.resolve(active);
      },
      subscribeDevice: (input) => {
        subscribed.push(input);
        return Promise.resolve();
      },
      unsubscribeDevice: () => {
        calls.push('unsubscribe');
        return Promise.resolve();
      },
    };
    api = { ...mock.client, notifications };
  };
  const render = () =>
    renderCoreHook(useDeviceReminderRenewal, {
      services,
      setup,
      ...(signedIn ? {} : { userId: null }),
    });
  return { render, calls, subscribed, askedWith };
}

describe('useDeviceReminderRenewal (BR45)', () => {
  it('sends again the address of a device active in this session, which may have changed', async () => {
    const { render, subscribed, askedWith } = setUp({ active: true, subscription: renewed });

    await render();

    await waitFor(() => expect(subscribed).toEqual([renewed]));
    // O navegador se inscreve de novo se a chave do servidor mudou.
    expect(askedWith).toEqual([config]);
  });

  it('turns the device off when the permission was withdrawn', async () => {
    const { render, calls, subscribed } = setUp({ active: true, subscription: null });

    await render();

    await waitFor(() => expect(calls).toContain('unsubscribe'));
    expect(subscribed).toEqual([]);
  });

  it('keeps the device when the system fails to give the address this time', async () => {
    const { render, calls, subscribed } = setUp({
      active: true,
      subscription: new Error('SERVICE_NOT_AVAILABLE'),
    });

    await render();

    await waitFor(() => expect(calls).toContain('currentSubscription'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).not.toContain('unsubscribe');
    expect(subscribed).toEqual([]);
  });

  it('keeps the device while the server has no push service for it', async () => {
    const { render, calls } = setUp({ active: true, subscription: null, channels: [] });

    await render();

    await waitFor(() => expect(calls).toEqual(['deviceActive']));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toEqual(['deviceActive']);
  });

  it('leaves alone a device that is not active in this session', async () => {
    const { render, calls, subscribed } = setUp({ active: false, subscription: renewed });

    await render();

    await waitFor(() => expect(calls).toEqual(['deviceActive']));
    expect(subscribed).toEqual([]);
  });

  it('does nothing without a signed-in account', async () => {
    const { render, calls } = setUp({
      active: true,
      subscription: renewed,
      signedIn: false,
    });

    await render();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls).toEqual([]);
  });
});
