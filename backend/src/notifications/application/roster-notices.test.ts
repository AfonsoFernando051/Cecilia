import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { InMemoryDeliveryLog, InMemorySubscriptions, RecordingChannels } from './fakes';
import type { NoticeRecipient, RosterNoticeRound, RosterNoticeSource } from './ports';
import { RosterNotices } from './roster-notices';

const DAY = 24 * 60 * 60 * 1000;
const startsAt = new Date('2027-01-10T20:00:00.000Z');
const before = (ms: number) => new Date(startsAt.getTime() - ms);
const event = { id: 'mass', title: 'Missa das 17h', startsAt, timezone: 'America/Sao_Paulo' };
const phoneOf = (userId: string) =>
  ({ id: `device-${userId}`, platform: 'android', token: userId }) as const;
const person = (userId: string): NoticeRecipient => ({
  userId,
  preferences: null,
  devices: [phoneOf(userId)],
});
const bruno = {
  event,
  userId: 'bruno',
  assignedBy: 'ana',
  assignedAt: before(10 * DAY),
  answer: 'pending',
  answeredAt: null,
  rescheduledAt: null,
  announcesReschedule: false,
} as const;

function setUp(
  round: RosterNoticeRound,
  people: readonly NoticeRecipient[] = [person('ana'), person('bruno')],
) {
  const asked: string[][] = [];
  const source: RosterNoticeSource = {
    subjects: async () => round,
    recipients: async (userIds) => {
      asked.push([...userIds]);
      return people.filter(({ userId }) => userIds.includes(userId));
    },
  };
  const subscriptions = new InMemorySubscriptions();
  const deliveries = new InMemoryDeliveryLog();
  const channels = new RecordingChannels();
  const notices = new RosterNotices({ source, subscriptions, deliveries, channels });
  return { asked, channels, deliveries, notices };
}

describe('RosterNotices (BR60)', () => {
  it('tells the person on the roster, once', async () => {
    const { channels, notices } = setUp({ now: before(10 * DAY), subjects: [bruno] });

    const report = await notices.run();
    await notices.run();

    expect(channels.sent).toEqual([
      { device: phoneOf('bruno'), notice: { kind: 'roster-assigned', event } },
    ]);
    expect(report.outcomes).toEqual([
      { platform: 'android', kind: 'roster-assigned', result: 'sent' },
    ]);
  });

  it('tells who put the roster together when someone cannot go', async () => {
    const { channels, notices } = setUp({
      now: before(5 * DAY),
      subjects: [{ ...bruno, answer: 'not_going', answeredAt: before(5 * DAY) }],
    });

    await notices.run();

    expect(channels.sent).toEqual([
      { device: phoneOf('ana'), notice: { kind: 'roster-declined', event } },
    ]);
  });

  it('respects who turned the roster notices off', async () => {
    const quiet = {
      ...person('bruno'),
      preferences: { ...DEFAULT_NOTIFICATION_PREFERENCES, roster: { enabled: false } },
    };
    const { channels, notices } = setUp({ now: before(DAY), subjects: [bruno] }, [quiet]);

    await notices.run();

    expect(channels.sent).toEqual([]);
  });

  it('records nothing for who has no device that can receive it', async () => {
    const { deliveries, notices } = setUp({ now: before(DAY), subjects: [bruno] }, [
      { ...person('bruno'), devices: [] },
    ]);

    await notices.run();

    expect(deliveries.claimed).toEqual([]);
  });

  it('does not look for people when there is nothing to say', async () => {
    const { asked, notices } = setUp({ now: before(5 * DAY), subjects: [bruno] });

    await notices.run();

    expect(asked).toEqual([]);
  });
});
