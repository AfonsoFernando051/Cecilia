import { describe, expect, it } from 'vitest';
import { FixedClock } from '../../kernel/application/fakes';
import { InMemorySubscriptions, RecordingChannels } from './fakes';
import type { DeviceOfRecipient, SignupDigestMessage } from './ports';
import { SignupDigest } from './signup-digest';
import { SIGNUP_NOTICE_WINDOW_MS, SignupNotices } from './signup-notices';

const phone: DeviceOfRecipient = { id: 'd1', platform: 'android', token: 'fcm-1' };
const browser: DeviceOfRecipient = {
  id: 'd2',
  platform: 'web',
  endpoint: 'https://push.test/2',
  keys: { p256dh: 'p', auth: 'a' },
};

function pushSource(recipients: { userId: string; devices: DeviceOfRecipient[] }[]) {
  const pending = new Map<string, string[]>();
  const windows: number[] = [];
  return {
    pending,
    windows,
    pushRecipients: () => Promise.resolve(recipients),
    claimNewcomers(recipientId: string, withinMs: number) {
      windows.push(withinMs);
      const names = pending.get(recipientId) ?? [];
      pending.delete(recipientId);
      return Promise.resolve(names);
    },
    forgetNoticesOlderThan: () => Promise.resolve(),
  };
}

function notices(source: ReturnType<typeof pushSource>, channels = new RecordingChannels()) {
  const subscriptions = new InMemorySubscriptions();
  return {
    channels,
    subscriptions,
    round: new SignupNotices({ source, subscriptions, channels }),
  };
}

describe('SignupNotices (BR85)', () => {
  it('sends one notice with every new account of the round, with short names, only once', async () => {
    const source = pushSource([{ userId: 'admin', devices: [phone] }]);
    source.pending.set('admin', ['Maria da Silva', 'João Souza']);
    const { round, channels, subscriptions } = notices(source);

    const { outcomes } = await round.run();
    await round.run();

    expect(channels.sent).toEqual([
      { device: phone, notice: { kind: 'signup', names: ['Maria S.', 'João S.'] } },
    ]);
    expect(outcomes).toEqual([{ platform: 'android', kind: 'signup', result: 'sent' }]);
    expect(subscriptions.used).toEqual(['d1']);
    expect(source.windows[0]).toBe(SIGNUP_NOTICE_WINDOW_MS);
  });

  it('sends nothing without new accounts', async () => {
    const { round, channels } = notices(pushSource([{ userId: 'admin', devices: [phone] }]));

    expect((await round.run()).outcomes).toEqual([]);
    expect(channels.sent).toEqual([]);
  });

  it('does not use up the notice of someone whose devices have no push service', async () => {
    const source = pushSource([{ userId: 'admin', devices: [browser] }]);
    source.pending.set('admin', ['Maria da Silva']);

    await notices(source).round.run();

    expect(source.pending.get('admin')).toEqual(['Maria da Silva']);
  });

  it('marks a device that is gone, and still reaches the others', async () => {
    const source = pushSource([{ userId: 'admin', devices: [phone, browser] }]);
    source.pending.set('admin', ['Ana']);
    const channels = new RecordingChannels(['android', 'web']);
    channels.results.set('fcm-1', 'gone');
    const { round, subscriptions } = notices(source, channels);

    await round.run();

    expect(subscriptions.expired.has('d1')).toBe(true);
    expect(subscriptions.used).toEqual(['d2']);
  });
});

function digest(names: readonly string[], instant = '2026-12-30T12:00:00.000Z') {
  const claimed = new Set<string>();
  const sent: SignupDigestMessage[] = [];
  const state = { refuse: false };
  const round = new SignupDigest({
    clock: new FixedClock(new Date(instant)),
    source: {
      emailRecipients: () => Promise.resolve([{ userId: 'admin', email: 'admin@example.test' }]),
      newcomersOn: () => Promise.resolve(names),
      claimDigest: (id, day) => {
        const key = `${id} ${day}`;
        const taken = claimed.has(key);
        claimed.add(key);
        return Promise.resolve(!taken);
      },
      releaseDigest: (id, day) => {
        claimed.delete(`${id} ${day}`);
        return Promise.resolve();
      },
    },
    mailer: {
      sendSignupDigest(message) {
        if (state.refuse) return Promise.reject(new Error('SMTP'));
        sent.push(message);
        return Promise.resolve();
      },
    },
  });
  return { round, sent, claimed, state };
}

describe('SignupDigest (BR85)', () => {
  it('sends the accounts of the previous day once', async () => {
    const { round, sent } = digest(['Maria da Silva']);

    expect(await round.run()).toEqual({ failed: 0 });
    await round.run();

    expect(sent).toEqual([{ to: 'admin@example.test', day: '2026-12-29', names: ['Maria S.'] }]);
  });

  it('sends nothing on a day without new accounts', async () => {
    const { round, sent, claimed } = digest([]);

    await round.run();

    expect(sent).toEqual([]);
    expect(claimed.size).toBe(0);
  });

  it('waits for 8 in the morning', async () => {
    const { round, sent } = digest(['Maria da Silva'], '2026-12-30T10:00:00.000Z');

    await round.run();

    expect(sent).toEqual([]);
  });

  it('tries again in the next round when the mail server refuses', async () => {
    const { round, sent, state } = digest(['Maria da Silva']);
    state.refuse = true;

    expect(await round.run()).toEqual({ failed: 1 });
    state.refuse = false;
    expect(await round.run()).toEqual({ failed: 0 });

    expect(sent).toHaveLength(1);
  });
});
