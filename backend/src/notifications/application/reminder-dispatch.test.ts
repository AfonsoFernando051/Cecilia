import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import {
  FixedCandidates,
  InMemoryDeliveryLog,
  InMemorySubscriptions,
  RecordingChannels,
} from './fakes';
import type { ReminderRecipient } from './ports';
import { ReminderDispatch } from './reminder-dispatch';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const startsAt = new Date('2026-12-19T20:00:00.000Z');
const before = (ms: number) => new Date(startsAt.getTime() - ms);

const phone = { id: 'subscription-1', platform: 'android', token: 'phone' } as const;
const tablet = { id: 'subscription-2', platform: 'android', token: 'tablet' } as const;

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
  platforms = ['android'] as const,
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
      { kind: 'setlist', result: 'sent' },
      { kind: 'setlist', result: 'sent' },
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

  it('removes a device whose token is no longer valid and records a successful send', async () => {
    const { subscriptions, channels, dispatch } = setUp(before(2 * DAY), [
      { ...ana, devices: [phone, tablet] },
    ]);
    await subscriptions.register({ ...phone, userId: 'ana', sessionId: 'session-1' });
    await subscriptions.register({ ...tablet, userId: 'ana', sessionId: 'session-2' });
    channels.results.set('tablet', 'gone');

    const report = await dispatch.run();

    expect(subscriptions.subscriptions.map(({ id }) => id)).toEqual(['subscription-1']);
    expect(subscriptions.used).toEqual(['subscription-1']);
    expect(report.outcomes).toEqual([
      { kind: 'setlist', result: 'sent' },
      { kind: 'setlist', result: 'gone' },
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
    const iphone = { id: 'subscription-3', platform: 'ios', token: 'iphone' } as const;
    const { channels, dispatch } = setUp(before(2 * DAY), [{ ...ana, devices: [phone, iphone] }]);

    await dispatch.run();

    expect(channels.sent.map(({ device }) => device.token)).toEqual(['phone']);
  });

  it('records nothing when no device of the member can receive the reminder', async () => {
    const iphone = { id: 'subscription-3', platform: 'ios', token: 'iphone' } as const;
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
});
