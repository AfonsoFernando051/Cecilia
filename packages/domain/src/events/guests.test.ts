import { describe, expect, it } from 'vitest';
import { guestInvitationRefusal } from './guests';

const mass = {
  type: 'mass',
  startsAt: '2027-01-10T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  status: 'scheduled',
  finishedAt: null,
} as const;
const before = new Date('2027-01-09T13:00:00.000Z');
const during = new Date('2027-01-10T13:30:00.000Z');

describe('inviting someone to play in an event (BR62)', () => {
  it('is possible before the event and while nobody finished it', () => {
    expect(guestInvitationRefusal(mass, before)).toBeNull();
    expect(guestInvitationRefusal(mass, during)).toBeNull();
  });

  it('is refused once the event is finished or cancelled', () => {
    const finished = { ...mass, finishedAt: '2027-01-10T13:20:00.000Z' };
    expect(guestInvitationRefusal(finished, during)).toBe('event-over');
    expect(guestInvitationRefusal({ ...mass, status: 'cancelled' }, before)).toBe(
      'event-cancelled',
    );
  });

  it('is refused after the last day of a retreat', () => {
    const retreat = { ...mass, type: 'retreat', endDate: '2027-01-11', endTime: '16:00' } as const;
    expect(guestInvitationRefusal(retreat, new Date('2027-01-11T12:00:00.000Z'))).toBeNull();
    expect(guestInvitationRefusal(retreat, new Date('2027-01-12T12:00:00.000Z'))).toBe(
      'event-over',
    );
  });
});
