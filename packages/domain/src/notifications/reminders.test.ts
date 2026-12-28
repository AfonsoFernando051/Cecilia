import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  dueReminder,
  reminderSlots,
  type NotificationPreferences,
} from './reminders';

const HOUR = 60 * 60 * 1000;
const startsAt = new Date('2026-12-19T20:00:00.000Z');
const hoursBefore = (hours: number) => new Date(startsAt.getTime() - hours * HOUR);
const longAgo = hoursBefore(24 * 30);

const withSetlist = (setlist: Partial<NotificationPreferences['setlist']>) => ({
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, ...setlist },
});
const withStart = (start: Partial<NotificationPreferences['start']>) => ({
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  start: { ...DEFAULT_NOTIFICATION_PREFERENCES.start, ...start },
});

const event = { startsAt, createdAt: longAgo, setlistPublished: false };

describe('reminderSlots', () => {
  it('starts the setlist reminder 3 days before and repeats it every day by default', () => {
    expect(reminderSlots('setlist', startsAt, DEFAULT_NOTIFICATION_PREFERENCES)).toEqual([
      hoursBefore(72),
      hoursBefore(48),
      hoursBefore(24),
    ]);
  });

  it('sends the setlist reminder a single time when the person chose once', () => {
    const preferences = withSetlist({ leadDays: 5, repeatHours: null });

    expect(reminderSlots('setlist', startsAt, preferences)).toEqual([hoursBefore(120)]);
  });

  it('repeats every 12 hours until before the start', () => {
    const preferences = withSetlist({ leadDays: 1, repeatHours: 12 });

    expect(reminderSlots('setlist', startsAt, preferences)).toEqual([
      hoursBefore(24),
      hoursBefore(12),
    ]);
  });

  it('never places a repetition at or after the start', () => {
    expect(
      reminderSlots('setlist', startsAt, withSetlist({ leadDays: 1, repeatHours: 48 })),
    ).toEqual([hoursBefore(24)]);
    expect(
      reminderSlots('setlist', startsAt, withSetlist({ leadDays: 5, repeatHours: 48 })),
    ).toEqual([hoursBefore(120), hoursBefore(72), hoursBefore(24)]);
  });

  it('warns once about the start, 1 hour before by default', () => {
    expect(reminderSlots('start', startsAt, DEFAULT_NOTIFICATION_PREFERENCES)).toEqual([
      hoursBefore(1),
    ]);
    expect(reminderSlots('start', startsAt, withStart({ leadMinutes: 1440 }))).toEqual([
      hoursBefore(24),
    ]);
  });
});

describe('dueReminder', () => {
  const due = (
    now: Date,
    overrides: Partial<typeof event> = {},
    preferences = DEFAULT_NOTIFICATION_PREFERENCES,
  ) => ({
    setlist: dueReminder('setlist', { ...event, ...overrides }, preferences, now),
    start: dueReminder('start', { ...event, ...overrides }, preferences, now),
  });

  it('has nothing due before the first instant', () => {
    expect(due(hoursBefore(73))).toEqual({ setlist: null, start: null });
  });

  it('is due from the instant itself until the next one', () => {
    expect(due(hoursBefore(72)).setlist).toEqual(hoursBefore(72));
    expect(due(hoursBefore(50)).setlist).toEqual(hoursBefore(72));
    expect(due(hoursBefore(48)).setlist).toEqual(hoursBefore(48));
  });

  it('gives only the last instant that passed when the server was late', () => {
    expect(due(hoursBefore(2)).setlist).toEqual(hoursBefore(24));
  });

  it('warns about the start at its lead and not before', () => {
    expect(due(hoursBefore(2)).start).toBeNull();
    expect(due(hoursBefore(0.5)).start).toEqual(hoursBefore(1));
  });

  it('never warns at or after the start', () => {
    expect(due(startsAt)).toEqual({ setlist: null, start: null });
    expect(due(new Date(startsAt.getTime() + HOUR))).toEqual({ setlist: null, start: null });
  });

  it('stops the setlist reminder once a revision is published, but still warns about the start', () => {
    expect(due(hoursBefore(0.5), { setlistPublished: true })).toEqual({
      setlist: null,
      start: hoursBefore(1),
    });
  });

  it('sends nothing for a reminder the person turned off', () => {
    const preferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, enabled: false },
      start: { ...DEFAULT_NOTIFICATION_PREFERENCES.start, enabled: false },
    };

    expect(due(hoursBefore(0.5), {}, preferences)).toEqual({ setlist: null, start: null });
  });

  it('ignores the instants before the event was created', () => {
    const createdTwoDaysBefore = { createdAt: hoursBefore(48.5) };

    expect(due(hoursBefore(48.4), createdTwoDaysBefore).setlist).toBeNull();
    expect(due(hoursBefore(48), createdTwoDaysBefore).setlist).toEqual(hoursBefore(48));
  });

  it('skips the start warning of an event created after its lead', () => {
    expect(due(hoursBefore(0.4), { createdAt: hoursBefore(0.5) }).start).toBeNull();
  });
});
