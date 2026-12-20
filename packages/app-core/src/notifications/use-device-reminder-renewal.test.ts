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
  expired = false,
  subscription,
  signedIn = true,
  channels = ['android'],
}: {
  active: boolean;
  expired?: boolean;
  /** `Error`: o sistema não deu o endereço desta vez. */
  subscription: DeviceSubscription | null | Error;
  signedIn?: boolean;
  channels?: PushConfig['channels'];
}) {
  const calls: string[] = [];
  const renewedWith: DeviceSubscription[] = [];
  const askedWith: unknown[] = [];
  let given: Promise<void> = Promise.resolve();
  const device: PushDevice = {
    platform: 'android',
    register: () => Promise.reject(new Error('a renovação nunca pede a permissão')),
    currentSubscription: async (...options) => {
      calls.push('currentSubscription');
      askedWith.push(options);
      await given;
      if (subscription instanceof Error) throw subscription;
      return subscription;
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
      deviceStatus: () => {
        calls.push('deviceStatus');
        return Promise.resolve({ active, expired });
      },
      subscribeDevice: () => Promise.reject(new Error('só o gesto da pessoa ativa')),
      renewDevice: (input) => {
        renewedWith.push(input);
        return Promise.resolve(true);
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
  /** O navegador demora a dar o endereço, até o teste liberar. */
  const hold = () => {
    let release = () => {};
    given = new Promise((resolve) => {
      release = resolve;
    });
    return () => release();
  };
  return { render, calls, renewedWith, askedWith, hold };
}

describe('useDeviceReminderRenewal (BR45)', () => {
  it('sends again the address of a device active in this session, which may have changed', async () => {
    const { render, renewedWith, askedWith } = setUp({ active: true, subscription: renewed });

    await render();

    await waitFor(() => expect(renewedWith).toEqual([renewed]));
    // O navegador se inscreve de novo se a chave do servidor mudou.
    expect(askedWith).toEqual([[config, { expired: false }]]);
  });

  it('asks for a new address when the push service dropped the old one, and turns it on again', async () => {
    const { render, renewedWith, askedWith } = setUp({
      active: false,
      expired: true,
      subscription: renewed,
    });

    await render();

    await waitFor(() => expect(renewedWith).toEqual([renewed]));
    expect(askedWith).toEqual([[config, { expired: true }]]);
  });

  it('gives up when the account left while the browser was giving the address', async () => {
    const { render, calls, renewedWith, hold } = setUp({ active: true, subscription: renewed });
    const release = hold();
    const { unmount } = await render();
    await waitFor(() => expect(calls).toContain('currentSubscription'));

    unmount();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(renewedWith).toEqual([]);
  });

  it('turns the device off when the permission was withdrawn', async () => {
    const { render, calls, renewedWith } = setUp({ active: true, subscription: null });

    await render();

    await waitFor(() => expect(calls).toContain('unsubscribe'));
    expect(renewedWith).toEqual([]);
  });

  it('keeps the device when the system fails to give the address this time', async () => {
    const { render, calls, renewedWith } = setUp({
      active: true,
      subscription: new Error('SERVICE_NOT_AVAILABLE'),
    });

    await render();

    await waitFor(() => expect(calls).toContain('currentSubscription'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).not.toContain('unsubscribe');
    expect(renewedWith).toEqual([]);
  });

  it('keeps the device while the server has no push service for it', async () => {
    const { render, calls } = setUp({ active: true, subscription: null, channels: [] });

    await render();

    await waitFor(() => expect(calls).toEqual(['deviceStatus']));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toEqual(['deviceStatus']);
  });

  it('leaves alone a device that is not active in this session', async () => {
    const { render, calls, renewedWith } = setUp({ active: false, subscription: renewed });

    await render();

    await waitFor(() => expect(calls).toEqual(['deviceStatus']));
    expect(renewedWith).toEqual([]);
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
