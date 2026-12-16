import type { NotificationsApi, PushPlatform } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PushDevice } from '../platform/services';
import { renderCoreHook } from '../test/render-core-hook';
import { useDeviceReminderRenewal } from './use-device-reminder-renewal';

function setUp({
  active,
  token,
  signedIn = true,
}: {
  active: boolean;
  /** `Error`: o sistema não deu o token desta vez. */
  token: string | null | Error;
  signedIn?: boolean;
}) {
  const calls: string[] = [];
  const subscribed: Array<{ platform: PushPlatform; token: string }> = [];
  const device: PushDevice = {
    platform: 'android',
    register: () => Promise.reject(new Error('a renovação nunca pede a permissão')),
    currentToken: () => {
      calls.push('currentToken');
      return token instanceof Error ? Promise.reject(token) : Promise.resolve(token);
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
  return { render, calls, subscribed };
}

describe('useDeviceReminderRenewal (BR45)', () => {
  it('sends again the token of a device active in this session, which may have changed', async () => {
    const { render, subscribed } = setUp({ active: true, token: 'token-novo' });

    await render();

    await waitFor(() => expect(subscribed).toEqual([{ platform: 'android', token: 'token-novo' }]));
  });

  it('turns the device off when the system no longer gives the token', async () => {
    const { render, calls, subscribed } = setUp({ active: true, token: null });

    await render();

    await waitFor(() => expect(calls).toContain('unsubscribe'));
    expect(subscribed).toEqual([]);
  });

  it('keeps the device when the system fails to give the token this time', async () => {
    const { render, calls, subscribed } = setUp({
      active: true,
      token: new Error('SERVICE_NOT_AVAILABLE'),
    });

    await render();

    await waitFor(() => expect(calls).toContain('currentToken'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).not.toContain('unsubscribe');
    expect(subscribed).toEqual([]);
  });

  it('leaves alone a device that is not active in this session', async () => {
    const { render, calls, subscribed } = setUp({ active: false, token: 'token-novo' });

    await render();

    await waitFor(() => expect(calls).toEqual(['deviceActive']));
    expect(subscribed).toEqual([]);
  });

  it('does nothing without a signed-in account', async () => {
    const { render, calls } = setUp({ active: true, token: 'token-novo', signedIn: false });

    await render();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(calls).toEqual([]);
  });
});
