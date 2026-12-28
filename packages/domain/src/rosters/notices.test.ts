import { describe, expect, it } from 'vitest';
import { dueRosterNotices, type RosterNoticeSubject } from './notices';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const startsAt = new Date('2027-01-10T20:00:00.000Z');
const before = (ms: number) => new Date(startsAt.getTime() - ms);
const pending: RosterNoticeSubject = {
  userId: 'bruno',
  assignedBy: 'ana',
  assignedAt: before(20 * DAY),
  answer: 'pending',
  answeredAt: null,
  rescheduledAt: null,
  announcesReschedule: false,
  startsAt,
};
const declined: RosterNoticeSubject = {
  ...pending,
  answer: 'not_going',
  answeredAt: before(10 * DAY),
};

describe('the notices of the roster', () => {
  it('tell the person when they are put on it', () => {
    expect(dueRosterNotices(pending, before(20 * DAY - HOUR))).toEqual([
      { kind: 'roster-assigned', userId: 'bruno', dueAt: before(20 * DAY) },
    ]);
  });

  it('do not tell who put themselves on it, nor who already answered', () => {
    const now = before(20 * DAY - HOUR);

    expect(dueRosterNotices({ ...pending, assignedBy: 'bruno' }, now)).toEqual([]);
    expect(
      dueRosterNotices({ ...pending, answer: 'going', answeredAt: before(20 * DAY) }, now),
    ).toEqual([]);
  });

  it('give up on an assignment the server could not announce within a day', () => {
    expect(dueRosterNotices(pending, before(18 * DAY))).toEqual([]);
  });

  it('remind who did not answer three days and one day before', () => {
    expect(dueRosterNotices(pending, before(3 * DAY + 1))).toEqual([]);
    expect(dueRosterNotices(pending, before(3 * DAY))).toEqual([
      { kind: 'roster-reminder', userId: 'bruno', dueAt: before(3 * DAY) },
    ]);
    expect(dueRosterNotices(pending, before(DAY / 2))).toEqual([
      { kind: 'roster-reminder', userId: 'bruno', dueAt: before(DAY) },
    ]);
  });

  it('do not remind right after the assignment', () => {
    const late = { ...pending, assignedAt: before(DAY + HOUR) };

    expect(dueRosterNotices(late, before(DAY)).map(({ kind }) => kind)).toEqual([
      'roster-assigned',
    ]);
  });

  it('tell who assigned when the person cannot go', () => {
    expect(dueRosterNotices(declined, before(10 * DAY - HOUR))).toEqual([
      { kind: 'roster-declined', userId: 'ana', dueAt: before(10 * DAY) },
    ]);
  });

  it('do not tell oneself about the own answer, nor an account that is gone', () => {
    const now = before(10 * DAY - HOUR);

    expect(dueRosterNotices({ ...declined, assignedBy: 'bruno' }, now)).toEqual([]);
    expect(dueRosterNotices({ ...declined, assignedBy: null }, now)).toEqual([]);
  });

  describe('after the date changed', () => {
    const moved = { ...pending, rescheduledAt: before(10 * DAY), announcesReschedule: true };

    it('ask for the answer again, also to who put themselves on it', () => {
      const asked = [{ kind: 'roster-rescheduled', userId: 'bruno', dueAt: before(10 * DAY) }];

      expect(dueRosterNotices(moved, before(10 * DAY - HOUR))).toEqual(asked);
      expect(dueRosterNotices({ ...moved, assignedBy: 'bruno' }, before(10 * DAY - HOUR))).toEqual(
        asked,
      );
    });

    it('take the place of the assignment that was not announced yet', () => {
      const justAssigned = { ...moved, assignedAt: before(10 * DAY + HOUR) };

      expect(
        dueRosterNotices(justAssigned, before(10 * DAY - HOUR)).map(({ kind }) => kind),
      ).toEqual(['roster-rescheduled']);
    });

    it('say nothing about the other dates of the same change', () => {
      const other = {
        ...moved,
        assignedAt: before(10 * DAY + HOUR),
        announcesReschedule: false,
      };

      expect(dueRosterNotices(other, before(10 * DAY - HOUR))).toEqual([]);
    });

    it('give up after a day and stop once the person answers', () => {
      expect(dueRosterNotices(moved, before(8 * DAY))).toEqual([]);
      expect(
        dueRosterNotices(
          { ...moved, answer: 'going', answeredAt: before(10 * DAY - 1) },
          before(10 * DAY - HOUR),
        ),
      ).toEqual([]);
    });

    it('do not remind right after it', () => {
      const late = { ...pending, rescheduledAt: before(DAY + HOUR), announcesReschedule: true };

      expect(dueRosterNotices(late, before(DAY)).map(({ kind }) => kind)).toEqual([
        'roster-rescheduled',
      ]);
    });
  });

  it('stop when the event starts', () => {
    expect(dueRosterNotices({ ...pending, assignedAt: before(HOUR) }, startsAt)).toEqual([]);
  });
});
