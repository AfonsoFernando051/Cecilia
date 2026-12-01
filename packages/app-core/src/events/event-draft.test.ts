import { describe, expect, it } from 'vitest';
import {
  EVENT_TIMEZONES,
  eventFormValuesOf,
  eventTimezoneOptions,
  newEventValues,
  validateEventDraft,
} from './event-draft';

const valid = { title: 'Missa', date: '2026-12-06', time: '10:00', location: 'Igreja' };

describe('validateEventDraft', () => {
  it('accepts a complete draft', () => {
    expect(validateEventDraft(valid)).toEqual({});
  });

  it('explains every missing field', () => {
    expect(validateEventDraft({ title: ' ', date: null, time: '', location: '' })).toEqual({
      title: 'Informe o título.',
      date: 'Informe a data.',
      time: 'Informe o horário.',
      location: 'Informe o local.',
    });
  });

  it.each(['25:00', '10:60', '9:00'])('rejects the time %j', (time) => {
    expect(validateEventDraft({ ...valid, time }).time).toBe('Informe o horário.');
  });

  it('offers Brazilian time zones starting with Brasília', () => {
    expect(EVENT_TIMEZONES[0]).toEqual({ value: 'America/Sao_Paulo', label: 'Brasília (UTC−3)' });
  });
});

describe('newEventValues', () => {
  it('starts an empty mass in Brasília time', () => {
    expect(newEventValues()).toEqual({
      type: 'mass',
      title: '',
      date: '',
      time: '10:00',
      location: '',
      timezone: 'America/Sao_Paulo',
    });
  });

  it('accepts a date coming from the calendar and ignores anything else', () => {
    expect(newEventValues('2026-12-13').date).toBe('2026-12-13');
    expect(newEventValues('amanhã').date).toBe('');
  });
});

describe('eventFormValuesOf', () => {
  it('shows the event in its own local date and time', () => {
    const values = eventFormValuesOf({
      id: 'event-1',
      ministryId: 'ministry-1',
      type: 'rehearsal',
      title: 'Ensaio',
      startsAt: '2026-12-07T01:30:00.000Z',
      timezone: 'America/Sao_Paulo',
      location: 'Salão',
      status: 'scheduled',
      version: 3,
    });

    expect(values).toEqual({
      type: 'rehearsal',
      title: 'Ensaio',
      date: '2026-12-06',
      time: '22:30',
      location: 'Salão',
      timezone: 'America/Sao_Paulo',
    });
  });
});

describe('eventTimezoneOptions', () => {
  it('offers the standard list for a known time zone', () => {
    expect(eventTimezoneOptions('America/Manaus')).toEqual(EVENT_TIMEZONES);
  });

  it('keeps an unlisted time zone selectable so editing does not change it', () => {
    expect(eventTimezoneOptions('Europe/Lisbon').at(-1)).toEqual({
      value: 'Europe/Lisbon',
      label: 'Europe/Lisbon',
    });
  });
});
