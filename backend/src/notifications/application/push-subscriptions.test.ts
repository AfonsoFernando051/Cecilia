import { describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf, SequentialIds } from '../../kernel/application/fakes';
import { InMemorySubscriptions, RecordingChannels } from './fakes';
import { PushSubscriptions } from './push-subscriptions';

const setUp = () => {
  const subscriptions = new InMemorySubscriptions();
  const transactions = new RecordingTransactions();
  const devices = new PushSubscriptions({
    subscriptions,
    channels: new RecordingChannels(['android']),
    ids: new SequentialIds('subscription'),
    transactions,
  });
  return { subscriptions, transactions, devices };
};

describe('PushSubscriptions', () => {
  it('tells the apps which platforms can receive reminders', () => {
    expect(setUp().devices.config()).toEqual({ channels: ['android'] });
  });

  it('ties the device to the session that activated it, in one transaction', async () => {
    const { subscriptions, transactions, devices } = setUp();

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
  });

  it('refuses a platform without a configured push service', async () => {
    const { subscriptions, devices } = setUp();

    const refusal = await refusalOf(
      devices.subscribe({ userId: 'ana', sessionId: 'session-1', platform: 'ios', token: 't1' }),
    );

    expect(refusal).toEqual({ kind: 'unavailable', code: 'push-unavailable' });
    expect(subscriptions.subscriptions).toEqual([]);
  });

  it('tells whether the current session has a device receiving reminders', async () => {
    const { devices } = setUp();
    await devices.subscribe({
      userId: 'ana',
      sessionId: 'session-1',
      platform: 'android',
      token: 't1',
    });

    expect(await devices.current('session-1')).toEqual({ active: true });
    expect(await devices.current('session-2')).toEqual({ active: false });
  });

  it('turns off only the device of the current session', async () => {
    const { subscriptions, devices } = setUp();
    await devices.subscribe({
      userId: 'ana',
      sessionId: 'session-1',
      platform: 'android',
      token: 't1',
    });
    await devices.subscribe({
      userId: 'ana',
      sessionId: 'session-2',
      platform: 'android',
      token: 't2',
    });

    await devices.unsubscribe('session-1');

    expect(subscriptions.subscriptions.map(({ token }) => token)).toEqual(['t2']);
  });
});
