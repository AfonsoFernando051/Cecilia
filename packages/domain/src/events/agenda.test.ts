import { describe, expect, it } from 'vitest';
import { homeAgenda } from './agenda';
import type { MinistryEvent } from './types';

const event = (id: string, startsAt: string, status: MinistryEvent['status'] = 'scheduled') => ({
  id,
  startsAt,
  status,
});

describe('homeAgenda', () => {
  const first = event('first', '2026-12-03T22:00:00.000Z');
  const second = event('second', '2026-12-06T13:00:00.000Z');
  const third = event('third', '2026-12-08T22:00:00.000Z');

  it('features the next scheduled event and lists the others after it', () => {
    const agenda = homeAgenda({ inProgress: [], upcoming: [first, second, third] }, 4);

    expect(agenda).toEqual({ featured: first, ongoing: [], next: [second, third] });
  });

  it('features the event that started last among those happening now', () => {
    const agenda = homeAgenda({ inProgress: [first, second], upcoming: [third] }, 4);

    expect(agenda).toEqual({ featured: second, ongoing: [first], next: [third] });
  });

  it('leaves cancelled events out', () => {
    const cancelled = event('cancelled', '2026-12-04T13:00:00.000Z', 'cancelled');

    const agenda = homeAgenda({ inProgress: [], upcoming: [cancelled, second] }, 4);

    expect(agenda).toEqual({ featured: second, ongoing: [], next: [] });
  });

  it('limits the events after the featured one', () => {
    const agenda = homeAgenda({ inProgress: [], upcoming: [first, second, third] }, 1);

    expect(agenda.next).toEqual([second]);
  });

  it('features nothing without events', () => {
    expect(homeAgenda({ inProgress: [], upcoming: [] }, 4)).toEqual({
      featured: null,
      ongoing: [],
      next: [],
    });
  });
});
