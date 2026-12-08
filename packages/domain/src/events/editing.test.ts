import { describe, expect, it } from 'vitest';
import { isEventEditable } from './editing';
import type { MinistryEvent } from './types';

const event: MinistryEvent = {
  id: 'event-1',
  ministryId: 'ministry-1',
  type: 'mass',
  title: 'Missa de exemplo',
  startsAt: '2026-12-20T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Igreja (fictícia)',
  status: 'scheduled',
  version: 1,
};

describe('isEventEditable', () => {
  it('allows editing a scheduled event', () => {
    expect(isEventEditable(event)).toBe(true);
  });

  it('refuses editing a cancelled event', () => {
    expect(isEventEditable({ ...event, status: 'cancelled' })).toBe(false);
  });
});
