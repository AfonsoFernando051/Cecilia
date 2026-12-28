import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import {
  addressOf,
  FixedCandidates,
  InMemoryDeliveryLog,
  InMemorySubscriptions,
  RecordingChannels,
} from './fakes';
import type { PushPlatform, ReminderRecipient } from './ports';
import { ReminderDispatch } from './reminder-dispatch';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const startsAt = new Date('2026-12-19T20:00:00.000Z');
const before = (ms: number) => new Date(startsAt.getTime() - ms);

const phone = { id: 'subscription-1', platform: 'android', token: 'phone' } as const;
const tablet = { id: 'subscription-2', platform: 'android', token: 'tablet' } as const;
const browser = {
  id: 'subscription-3',
  platform: 'web',
  endpoint: 'https://fcm.googleapis.com/fcm/send/browser',
  keys: { p256dh: 'p256dh', auth: 'auth' },
} as const;

const ana: ReminderRecipient = {
  eventId: 'event-1',
  title: 'Missa das 17h',
  startsAt,
  timezone: 'America/Sao_Paulo',
  createdAt: before(30 * DAY),
  setlistPublished: false,
  userId: 'ana',
  preferences: null,
  devices: [phone],
  delivered: [],
};

const event = {
  id: 'event-1',
  title: 'Missa das 17h',
  startsAt,
  timezone: 'America/Sao_Paulo',
};

function setUp(
  now: Date,
  recipients: readonly ReminderRecipient[],
  platforms: readonly PushPlatform[] = ['android'],
) {
  const candidates = new FixedCandidates({ now, recipients });
  const subscriptions = new InMemorySubscriptions();
  const deliveries = new InMemoryDeliveryLog();
  const channels = new RecordingChannels(platforms);
  const dispatch = new ReminderDispatch({ candidates, subscriptions, deliveries, channels });
  return { candidates, subscriptions, deliveries, channels, dispatch };
}

describe('ReminderDispatch', () => {
  it('sends the due setlist reminder to every device of the member, once', async () => {
    const { deliveries, channels, dispatch } = setUp(before(2 * DAY), [
      { ...ana, devices: [phone, tablet] },
    ]);

    const report = await dispatch.run();

    expect(channels.sent).toEqual([
      { device: phone, notice: { kind: 'setlist', event } },
      { device: tablet, notice: { kind: 'setlist', event } },
    ]);
    expect(deliveries.claimed).toEqual([
      { userId: 'ana', eventId: 'event-1', kind: 'setlist', dueAt: before(2 * DAY) },
    ]);
    expect(report.outcomes).toEqual([
      { platform: 'android', kind: 'setlist', result: 'sent' },
      { platform: 'android', kind: 'setlist', result: 'sent' },
    ]);
  });

  it('warns about the start with the lead the person chose', async () => {
    const preferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      start: { enabled: true, leadMinutes: 30 },
    } as const;
    const { channels, dispatch } = setUp(before(20 * 60 * 1000), [
      { ...ana, setlistPublished: true, preferences },
    ]);

    await dispatch.run();

    expect(channels.sent).toEqual([
      { device: phone, notice: { kind: 'start', event, leadMinutes: 30 } },
    ]);
  });

  it('sends nothing when no reminder is due', async () => {
    const { deliveries, channels, dispatch } = setUp(before(4 * DAY), [ana]);

    expect((await dispatch.run()).outcomes).toEqual([]);
    expect(channels.sent).toEqual([]);
    expect(deliveries.claimed).toEqual([]);
  });

  it('does not try again a reminder the person already received', async () => {
    const { deliveries, channels, dispatch } = setUp(before(2 * DAY), [
      { ...ana, delivered: [{ kind: 'setlist', dueAt: before(2 * DAY) }] },
    ]);

    await dispatch.run();

    expect(channels.sent).toEqual([]);
    expect(deliveries.claimed).toEqual([]);
  });

  it('leaves the reminder to the round that claimed it first', async () => {
    const { deliveries, channels, dispatch } = setUp(before(2 * DAY), [ana]);
    await deliveries.claim({
      userId: 'ana',
      eventId: 'event-1',
      kind: 'setlist',
      dueAt: before(2 * DAY),
    });

    await dispatch.run();

    expect(channels.sent).toEqual([]);
  });

  it('marks the device whose token is no longer valid and records a successful send', async () => {
    const { subscriptions, channels, dispatch } = setUp(before(2 * DAY), [
      { ...ana, devices: [phone, tablet] },
    ]);
    await subscriptions.register({ ...phone, userId: 'ana', sessionId: 'session-1' });
    await subscriptions.register({ ...tablet, userId: 'ana', sessionId: 'session-2' });
    channels.results.set('tablet', 'gone');

    const report = await dispatch.run();

    expect([...subscriptions.expired]).toEqual(['subscription-2']);
    expect(subscriptions.used).toEqual(['subscription-1']);
    expect(report.outcomes).toEqual([
      { platform: 'android', kind: 'setlist', result: 'sent' },
      { platform: 'android', kind: 'setlist', result: 'gone' },
    ]);
  });

  it('keeps a device when the push service failed for another reason', async () => {
    const { subscriptions, channels, dispatch } = setUp(before(2 * DAY), [ana]);
    await subscriptions.register({ ...phone, userId: 'ana', sessionId: 'session-1' });
    channels.results.set('phone', 'failed');

    await dispatch.run();

    expect(subscriptions.subscriptions).toHaveLength(1);
    expect(subscriptions.used).toEqual([]);
  });

  it('skips the devices of a platform whose push service is not configured', async () => {
    const iphone = { id: 'subscription-4', platform: 'ios', token: 'iphone' } as const;
    const { channels, dispatch } = setUp(before(2 * DAY), [{ ...ana, devices: [phone, iphone] }]);

    await dispatch.run();

    expect(channels.sent.map(({ device }) => addressOf(device))).toEqual(['phone']);
  });

  it('records nothing when no device of the member can receive the reminder', async () => {
    const iphone = { id: 'subscription-4', platform: 'ios', token: 'iphone' } as const;
    const { deliveries, channels, dispatch } = setUp(before(2 * DAY), [
      { ...ana, devices: [iphone] },
    ]);

    await dispatch.run();

    expect(channels.sent).toEqual([]);
    expect(deliveries.claimed).toEqual([]);
  });

  it('clears the devices of ended sessions and looks 8 days ahead, covering the longest lead', async () => {
    const { candidates, subscriptions, dispatch } = setUp(before(2 * DAY), []);

    await dispatch.run();

    expect(subscriptions.endedSessionsCleared).toBe(1);
    expect(candidates.horizonMs).toBe(8 * DAY);
  });

  it('reaches a person on every channel, with one record of the reminder', async () => {
    const { deliveries, channels, dispatch } = setUp(
      before(2 * DAY),
      [{ ...ana, devices: [phone, browser] }],
      ['android', 'web'],
    );

    const report = await dispatch.run();

    expect(channels.sent).toEqual([
      { device: phone, notice: { kind: 'setlist', event } },
      { device: browser, notice: { kind: 'setlist', event } },
    ]);
    expect(deliveries.claimed).toHaveLength(1);
    expect(report.outcomes).toEqual([
      { platform: 'android', kind: 'setlist', result: 'sent' },
      { platform: 'web', kind: 'setlist', result: 'sent' },
    ]);
  });

  it('keeps reaching the phone while the web channel is off', async () => {
    const { channels, dispatch } = setUp(before(2 * DAY), [{ ...ana, devices: [phone, browser] }]);

    await dispatch.run();

    expect(channels.sent.map(({ device }) => device.platform)).toEqual(['android']);
  });

  it('marks a browser subscription the push service says is gone, keeping the others', async () => {
    const otherBrowser = { ...browser, id: 'subscription-5', endpoint: `${browser.endpoint}-2` };
    const { subscriptions, channels, dispatch } = setUp(
      before(2 * DAY),
      [{ ...ana, devices: [browser, otherBrowser] }],
      ['web'],
    );
    await subscriptions.register({ ...browser, userId: 'ana', sessionId: 'session-1' });
    await subscriptions.register({ ...otherBrowser, userId: 'ana', sessionId: 'session-2' });
    channels.results.set(browser.endpoint, 'gone');
    channels.results.set(otherBrowser.endpoint, 'failed');

    const report = await dispatch.run();

    expect([...subscriptions.expired]).toEqual([browser.id]);
    expect(subscriptions.used).toEqual([]);
    expect(report.outcomes).toEqual([
      { platform: 'web', kind: 'setlist', result: 'gone' },
      { platform: 'web', kind: 'setlist', result: 'failed' },
    ]);
  });

  describe('with a push service that does not answer (DEM-103)', () => {
    const person = (name: string, over: Partial<ReminderRecipient> = {}): ReminderRecipient => ({
      ...ana,
      userId: name,
      devices: [{ id: name, platform: 'android', token: name }],
      ...over,
    });
    /** Deixa rodar o que não depende dos envios presos. */
    const settle = () => new Promise((resolve) => setImmediate(resolve));

    /** Os envios de `stuck` só terminam em `release`. */
    function setUpStuck(recipients: readonly ReminderRecipient[], stuck: readonly string[]) {
      const context = setUp(before(2 * DAY), recipients);
      const releases: (() => void)[] = [];
      let sending = 0;
      const most = { atOnce: 0 };
      const send = context.channels.send.bind(context.channels);
      context.channels.send = async (device, notice) => {
        sending += 1;
        most.atOnce = Math.max(most.atOnce, sending);
        const result = await send(device, notice);
        if (stuck.includes(device.id)) await new Promise<void>((done) => releases.push(done));
        sending -= 1;
        return result;
      };
      const release = () => releases.splice(0).forEach((done) => done());
      const reached = () => context.channels.sent.map(({ device }) => device.id);
      return { ...context, most, release, reached };
    }

    it('reaches the others while one send is stuck', async () => {
      const { dispatch, reached, release } = setUpStuck(
        [person('presa'), person('bia'), person('caio')],
        ['presa'],
      );

      const round = dispatch.run();
      await settle();

      expect(reached()).toEqual(['presa', 'bia', 'caio']);
      release();
      expect((await round).outcomes).toHaveLength(3);
    });

    it('sends only a few at a time, each one once', async () => {
      const names = Array.from({ length: 12 }, (_, index) => `pessoa-${index}`);
      const { deliveries, dispatch, most, reached, release } = setUpStuck(
        names.map((name) => person(name)),
        names,
      );

      const round = dispatch.run();
      await settle();
      expect(reached()).toHaveLength(5);
      // Quem ainda espera a vez não foi registrado: se o servidor cair, a próxima rodada envia.
      expect(deliveries.claimed).toHaveLength(5);
      while (reached().length < names.length) {
        release();
        await settle();
      }
      release();
      await round;

      expect(most.atOnce).toBe(5);
      expect([...reached()].sort()).toEqual([...names].sort());
    });

    it('sends first the reminders of events about to start', async () => {
      const soon = new Date(before(2 * DAY).getTime() + 30 * 60 * 1000);
      const { dispatch, channels } = setUp(before(2 * DAY), [
        person('repertorio'),
        person('comeca', { eventId: 'event-2', startsAt: soon, setlistPublished: true }),
      ]);

      await dispatch.run();

      expect(channels.sent.map(({ notice }) => notice.kind)).toEqual(['start', 'setlist']);
    });

    it('stops taking reminders when the database fails, after the sends in progress', async () => {
      const names = ['presa', ...Array.from({ length: 9 }, (_, index) => `pessoa-${index}`)];
      const { deliveries, dispatch, reached, release } = setUpStuck(
        names.map((name) => person(name)),
        ['presa'],
      );
      const claim = deliveries.claim.bind(deliveries);
      deliveries.claim = (delivery) =>
        delivery.userId === 'pessoa-0' ? Promise.reject(new Error('sem banco')) : claim(delivery);
      let ended = false;

      const round = dispatch.run().finally(() => (ended = true));
      const failure = expect(round).rejects.toThrow('sem banco');
      await settle();

      expect(ended).toBe(false);
      expect(reached().length).toBeLessThan(names.length - 1);
      release();
      await failure;
    });
  });

  describe('on a browser, under the same rules (BR44)', () => {
    const onBrowser = { ...ana, devices: [browser] };
    const run = async (now: Date, recipient: ReminderRecipient) => {
      const { channels, deliveries, dispatch } = setUp(now, [recipient], ['web']);
      await dispatch.run();
      return { notices: channels.sent.map(({ notice }) => notice), claimed: deliveries.claimed };
    };

    it('reminds to publish the setlist from the lead the person chose', async () => {
      const preferences = {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        setlist: { enabled: true, leadDays: 1, repeatHours: null },
      } as const;

      expect((await run(before(2 * DAY), { ...onBrowser, preferences })).notices).toEqual([]);
      expect((await run(before(20 * HOUR), { ...onBrowser, preferences })).notices).toEqual([
        { kind: 'setlist', event },
      ]);
    });

    it('repeats the setlist reminder at the frequency the person chose', async () => {
      const preferences = {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        setlist: { enabled: true, leadDays: 3, repeatHours: 12 },
      } as const;

      const { claimed } = await run(before(2 * DAY + 11 * HOUR), { ...onBrowser, preferences });

      expect(claimed.map(({ dueAt }) => dueAt)).toEqual([before(2 * DAY + 12 * HOUR)]);
    });

    it('stops the setlist reminder once it is published, still warning about the start', async () => {
      const { notices } = await run(before(30 * 60 * 1000), {
        ...onBrowser,
        setlistPublished: true,
      });

      expect(notices).toEqual([{ kind: 'start', event, leadMinutes: 60 }]);
    });

    it('sends neither reminder when the person turned both off', async () => {
      const preferences = {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, enabled: false },
        start: { ...DEFAULT_NOTIFICATION_PREFERENCES.start, enabled: false },
      } as const;

      expect((await run(before(30 * 60 * 1000), { ...onBrowser, preferences })).notices).toEqual(
        [],
      );
    });

    it('sends nothing once the event started', async () => {
      expect((await run(new Date(startsAt.getTime() + 60_000), onBrowser)).notices).toEqual([]);
    });

    it('does not count the instants before the event was created', async () => {
      const createdAt = before(2 * DAY - HOUR);

      expect((await run(before(2 * DAY - 2 * HOUR), { ...onBrowser, createdAt })).notices).toEqual(
        [],
      );
    });
  });
});
