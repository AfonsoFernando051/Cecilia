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
  endTime: '',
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
    const draft = { ...valid, type: 'retreat', endDate, endTime: '16:00' } as const;
    expect(validateEventDraft(draft).endDate).toBe(message);
  });

  it('accepts a retreat of one or more days, and ignores the end of a mass', () => {
    const retreat = { ...valid, type: 'retreat', endTime: '16:00' } as const;

    expect(validateEventDraft({ ...retreat, endDate: '2026-12-06' })).toEqual({});
    expect(validateEventDraft({ ...retreat, endDate: '2026-12-08', endTime: '08:00' })).toEqual({});
    expect(validateEventDraft({ ...valid, endDate: '2026-12-01', endTime: '08:00' })).toEqual({});
  });

  it.each([
    ['', 'Informe o horário de término.'],
    ['25:00', 'Informe o horário de término.'],
    ['10:00', 'O término deve ser depois do início.'],
    ['09:00', 'O término deve ser depois do início.'],
  ])('rejects a one-day retreat from 10:00 ending at "%s"', (endTime, message) => {
    const draft = { ...valid, type: 'retreat', endDate: valid.date, endTime } as const;

    expect(validateEventDraft(draft)).toEqual({ endTime: message });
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
      endTime: '',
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
      endTime: null,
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
      endTime: '',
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
