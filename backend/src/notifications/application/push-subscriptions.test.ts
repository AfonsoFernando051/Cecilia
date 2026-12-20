import { describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf, SequentialIds } from '../../kernel/application/fakes';
import {
  InMemorySubscriptions,
  RecordingChannels,
  RecordingSubscriptionMetrics,
  WEB_PUSH_PUBLIC_KEY,
} from './fakes';
import type { PushPlatform } from './ports';
import { PushSubscriptions } from './push-subscriptions';

const browser = {
  platform: 'web',
  endpoint: 'https://fcm.googleapis.com/fcm/send/browser-1',
  keys: { p256dh: 'p256dh-1', auth: 'auth-1' },
} as const;

const setUp = (platforms: readonly PushPlatform[] = ['android']) => {
  const subscriptions = new InMemorySubscriptions();
  const transactions = new RecordingTransactions();
  const channels = new RecordingChannels(platforms);
  const metrics = new RecordingSubscriptionMetrics();
  const devices = new PushSubscriptions({
    subscriptions,
    channels,
    ids: new SequentialIds('subscription'),
    transactions,
    metrics,
  });
  return { subscriptions, transactions, channels, metrics, devices };
};

describe('PushSubscriptions', () => {
  it('tells the apps which platforms can receive reminders, without a browser key', () => {
    expect(setUp().devices.config()).toEqual({ channels: ['android'], webPushPublicKey: null });
  });

  // Os apps já instalados recusam uma plataforma que não conhecem: a chave basta ao navegador.
  it('gives the browser the public VAPID key, and not a platform unknown to installed apps', () => {
    expect(setUp(['android', 'web']).devices.config()).toEqual({
      channels: ['android'],
      webPushPublicKey: WEB_PUSH_PUBLIC_KEY,
    });
  });

  it('ties the device to the session that activated it, in one transaction', async () => {
    const { subscriptions, transactions, metrics, devices } = setUp();

    await devices.subscribe({
      userId: 'ana',
      sessionId: 'session-1',
      platform: 'android',
      token: 't1',
    });

    expect(subscriptions.subscriptions).toEqual([
      {
        id: 'subscription-1',
        userId: 'ana',
        sessionId: 'session-1',
        platform: 'android',
        token: 't1',
      },
    ]);
    expect(transactions.committed).toBe(1);
    expect(metrics.recorded).toEqual([['android', 'active']]);
  });

  it('ties a browser to the session with the address and keys of its subscription', async () => {
    const { subscriptions, metrics, devices } = setUp(['web']);

    await devices.subscribe({ userId: 'ana', sessionId: 'session-1', ...browser });

    expect(subscriptions.subscriptions).toEqual([
      { id: 'subscription-1', userId: 'ana', sessionId: 'session-1', ...browser },
    ]);
    expect(metrics.recorded).toEqual([['web', 'active']]);
  });

  it('refuses a platform without a configured push service', async () => {
    const { subscriptions, metrics, devices } = setUp();

    const refusal = await refusalOf(
      devices.subscribe({ userId: 'ana', sessionId: 'session-1', platform: 'ios', token: 't1' }),
    );

    expect(refusal).toEqual({ kind: 'unavailable', code: 'push-unavailable' });
    expect(subscriptions.subscriptions).toEqual([]);
    expect(metrics.recorded).toEqual([['ios', 'unavailable']]);
  });

  it('refuses a browser while the web channel is off', async () => {
    const { devices } = setUp(['android']);

    const refusal = await refusalOf(
      devices.subscribe({ userId: 'ana', sessionId: 'session-1', ...browser }),
    );

    expect(refusal).toEqual({ kind: 'unavailable', code: 'push-unavailable' });
  });

  it('refuses an address the push service of the platform does not accept', async () => {
    const { subscriptions, channels, metrics, devices } = setUp(['web']);
    channels.refused.add(browser.endpoint);

    const refusal = await refusalOf(
      devices.subscribe({ userId: 'ana', sessionId: 'session-1', ...browser }),
    );

    expect(refusal).toEqual({ kind: 'invalid', code: 'invalid-push-subscription' });
    expect(subscriptions.subscriptions).toEqual([]);
    expect(metrics.recorded).toEqual([['web', 'refused']]);
  });

  it('tells whether the current session has a device receiving reminders', async () => {
    const { devices } = setUp();
    await devices.subscribe({
      userId: 'ana',
      sessionId: 'session-1',
      platform: 'android',
      token: 't1',
    });

    expect(await devices.current('session-1')).toEqual({ active: true, expired: false });
    expect(await devices.current('session-2')).toEqual({ active: false, expired: false });
  });

  it('tells that the address of the device is no longer valid, for the client to renew it', async () => {
    const { subscriptions, devices } = setUp(['web']);
    await devices.subscribe({ userId: 'ana', sessionId: 'session-1', ...browser });

    await subscriptions.markExpired('subscription-1');

    expect(await devices.current('session-1')).toEqual({ active: false, expired: true });
  });

  it('renews the address of a session that is still turned on, in one transaction', async () => {
    const { subscriptions, transactions, metrics, devices } = setUp(['web']);
    await devices.subscribe({ userId: 'ana', sessionId: 'session-1', ...browser });
    await subscriptions.markExpired('subscription-1');
    const endpoint = 'https://fcm.googleapis.com/fcm/send/browser-2';

    const renewed = await devices.renew({
      userId: 'ana',
      sessionId: 'session-1',
      ...browser,
      endpoint,
    });

    expect(renewed).toEqual({ active: true });
    expect(subscriptions.subscriptions).toEqual([
      expect.objectContaining({ sessionId: 'session-1', endpoint }),
    ]);
    expect(await devices.current('session-1')).toEqual({ active: true, expired: false });
    expect(transactions.committed).toBe(2);
    expect(metrics.recorded).toHaveLength(2);
  });

  it('never turns on, by a renewal, a session the person turned off', async () => {
    const { subscriptions, metrics, devices } = setUp(['web']);

    const renewed = await devices.renew({ userId: 'ana', sessionId: 'session-1', ...browser });

    expect(renewed).toEqual({ active: false });
    expect(subscriptions.subscriptions).toEqual([]);
    expect(metrics.recorded).toEqual([]);
  });

  it('refuses in a renewal the same addresses it refuses in the activation', async () => {
    const { channels, devices } = setUp(['web']);
    await devices.subscribe({ userId: 'ana', sessionId: 'session-1', ...browser });
    channels.refused.add(browser.endpoint);

    const refusal = await refusalOf(
      devices.renew({ userId: 'ana', sessionId: 'session-1', ...browser }),
    );

    expect(refusal).toEqual({ kind: 'invalid', code: 'invalid-push-subscription' });
  });

  it('turns off only the device of the current session', async () => {
    const { subscriptions, devices } = setUp(['android', 'web']);
    await devices.subscribe({
      userId: 'ana',
      sessionId: 'session-1',
      platform: 'android',
      token: 't1',
    });
    await devices.subscribe({ userId: 'ana', sessionId: 'session-2', ...browser });

    await devices.unsubscribe('session-1');

    expect(subscriptions.subscriptions.map(({ sessionId }) => sessionId)).toEqual(['session-2']);
  });
});
