import { describe, expect, it } from 'vitest';
import {
  EVENT_TIMEZONES,
  eventFormValuesOf,
  eventTimezoneOptions,
  newEventValues,
  validateEventDraft,
} from './event-draft';

const valid = {
  type: 'mass',
  title: 'Missa',
  date: '2026-12-06',
  endDate: '',
  time: '10:00',
  location: 'Igreja',
} as const;

describe('validateEventDraft', () => {
  it('accepts a complete draft', () => {
    expect(validateEventDraft(valid)).toEqual({});
  });

  it('explains every missing field', () => {
    expect(
      validateEventDraft({ ...valid, title: ' ', date: null, time: '', location: '' }),
    ).toEqual({
      title: 'Informe o título.',
      date: 'Informe a data.',
      time: 'Informe o horário.',
      location: 'Informe o local.',
    });
  });

  it.each(['25:00', '10:60', '9:00'])('rejects the time %j', (time) => {
    expect(validateEventDraft({ ...valid, time }).time).toBe('Informe o horário.');
  });

  it.each([
    ['', 'Informe a data de término.'],
    ['2026-12-05', 'O término não pode ser antes do início.'],
  ])('rejects a retreat ending on "%s"', (endDate, message) => {
    expect(validateEventDraft({ ...valid, type: 'retreat', endDate }).endDate).toBe(message);
  });

  it('accepts a retreat of one or more days, and ignores the end date of a mass', () => {
    expect(validateEventDraft({ ...valid, type: 'retreat', endDate: '2026-12-06' })).toEqual({});
    expect(validateEventDraft({ ...valid, type: 'retreat', endDate: '2026-12-08' })).toEqual({});
    expect(validateEventDraft({ ...valid, endDate: '2026-12-01' })).toEqual({});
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
      endDate: '',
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
      endDate: null,
      timezone: 'America/Sao_Paulo',
      location: 'Salão',
      status: 'scheduled',
      version: 3,
    });

    expect(values).toEqual({
      type: 'rehearsal',
      title: 'Ensaio',
      date: '2026-12-06',
      endDate: '',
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
