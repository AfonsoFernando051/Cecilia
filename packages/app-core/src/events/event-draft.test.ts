import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import {
  changeEventDate,
  chosenDays,
  duplicateEventValues,
  EVENT_TIMEZONES,
  eventFormValuesOf,
  eventTimezoneOptions,
  newEventValues,
  nextDateValues,
  validateEventDraft,
  withAnotherDate,
  withoutDate,
} from './event-draft';
import { NO_REPEAT } from './repeat-choice';

const valid = {
  type: 'mass',
  title: 'Missa',
  date: '2026-12-06',
  endDate: '',
  endTime: '',
  time: '10:00',
  location: 'Igreja',
  timezone: 'America/Sao_Paulo',
  otherDates: [],
  repeat: NO_REPEAT,
} as const;

describe('validateEventDraft', () => {
  it('accepts a complete draft', () => {
    expect(validateEventDraft(valid, ptBR)).toEqual({});
  });

  it('explains every missing field', () => {
    expect(
      validateEventDraft({ ...valid, title: ' ', date: '', time: '', location: '' }, ptBR),
    ).toEqual({
      title: 'Informe o título.',
      date: 'Informe a data.',
      time: 'Informe o horário.',
      location: 'Informe o local.',
    });
  });

  it.each(['25:00', '10:60', '9:00'])('rejects the time %j', (time) => {
    expect(validateEventDraft({ ...valid, time }, ptBR).time).toBe('Informe o horário.');
  });

  it.each([
    ['', 'Informe a data de término.'],
    ['2026-12-05', 'O término não pode ser antes do início.'],
  ])('rejects a retreat ending on "%s"', (endDate, message) => {
    const draft = { ...valid, type: 'retreat', endDate, endTime: '16:00' } as const;
    expect(validateEventDraft(draft, ptBR).endDate).toBe(message);
  });

  it('accepts a retreat of one or more days, and ignores the end of a mass', () => {
    const retreat = { ...valid, type: 'retreat', endTime: '16:00' } as const;

    expect(validateEventDraft({ ...retreat, endDate: '2026-12-06' }, ptBR)).toEqual({});
    expect(
      validateEventDraft({ ...retreat, endDate: '2026-12-08', endTime: '08:00' }, ptBR),
    ).toEqual({});
    expect(validateEventDraft({ ...valid, endDate: '2026-12-01', endTime: '08:00' }, ptBR)).toEqual(
      {},
    );
  });

  it.each([
    ['', 'Informe o horário de término.'],
    ['25:00', 'Informe o horário de término.'],
    ['10:00', 'O término deve ser depois do início.'],
    ['09:00', 'O término deve ser depois do início.'],
  ])('rejects a one-day retreat from 10:00 ending at "%s"', (endTime, message) => {
    const draft = { ...valid, type: 'retreat', endDate: valid.date, endTime } as const;

    expect(validateEventDraft(draft, ptBR)).toEqual({ endTime: message });
  });

  it('offers Brazilian time zones starting with Brasília', () => {
    expect(eventTimezoneOptions('America/Sao_Paulo', ptBR)[0]).toEqual({
      value: 'America/Sao_Paulo',
      label: 'Brasília (UTC−3)',
    });
  });
});

describe('validateEventDraft with several dates (BR39)', () => {
  const sunday = { date: '2026-12-20', time: '10:00', endDate: '', endTime: '' };

  it('accepts other dates, even on the same day at another time', () => {
    const otherDates = [sunday, { ...sunday, time: '19:00' }];

    expect(validateEventDraft({ ...valid, otherDates }, ptBR)).toEqual({});
  });

  it('explains what is missing in each date', () => {
    const empty = { ...sunday, date: '', time: '' };

    expect(validateEventDraft({ ...valid, otherDates: [sunday, empty] }, ptBR)).toEqual({
      otherDates: new Map([[empty, { date: 'Informe a data.', time: 'Informe o horário.' }]]),
    });
  });

  it('keeps each error with its date when another leaves the form, until it changes', () => {
    const twoMissing = withAnotherDate(withAnotherDate(newEventValues('2026-12-19')));
    const filled = changeEventDate(twoMissing, 1, 'date', '2026-12-27');
    const { otherDates: errors } = validateEventDraft(filled, ptBR);

    const errorsOf = (values: typeof filled) => values.otherDates.map((date) => errors?.get(date));
    expect(errorsOf(filled)).toEqual([{ date: 'Informe a data.' }, undefined]);
    expect(errorsOf(withoutDate(filled, 0))).toEqual([undefined]);
    expect(errorsOf(changeEventDate(filled, 0, 'date', '2026-12-20'))).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('points at the date that repeats an earlier one, the first included', () => {
    const first = { date: valid.date, time: valid.time, endDate: '', endTime: '' };
    const repeated = { date: 'O evento já tem uma data neste dia e horário.' };

    const again = { ...sunday };
    const { otherDates } = validateEventDraft(
      { ...valid, otherDates: [first, sunday, again] },
      ptBR,
    );

    expect([first, sunday, again].map((date) => otherDates?.get(date))).toEqual([
      repeated,
      undefined,
      repeated,
    ]);
  });

  it('asks for the end of each date of a retreat', () => {
    const retreat = { ...valid, type: 'retreat', endDate: '2026-12-08', endTime: '16:00' } as const;
    const july = { date: '2027-07-09', time: '19:00', endDate: '2027-07-08', endTime: '' };

    expect(
      validateEventDraft({ ...retreat, otherDates: [july] }, ptBR).otherDates?.get(july),
    ).toEqual({
      endDate: 'O término não pode ser antes do início.',
      endTime: 'Informe o horário de término.',
    });
  });
});

describe('the dates of the form', () => {
  const filled = { ...newEventValues('2026-12-19'), time: '19:00', endTime: '21:00' };

  it('starts another date with the times of the previous one and no day', () => {
    const once = withAnotherDate(filled);
    const twice = withAnotherDate(changeEventDate(once, 0, 'time', '10:00'));

    expect(once.otherDates).toEqual([{ date: '', time: '19:00', endDate: '', endTime: '21:00' }]);
    expect(twice.otherDates.map(({ time }) => time)).toEqual(['10:00', '10:00']);
    expect(nextDateValues(filled)).toEqual(once.otherDates[0]);
  });

  it('changes and removes one date, leaving the others', () => {
    const two = withAnotherDate(withAnotherDate(filled));
    const changed = changeEventDate(two, 1, 'date', '2026-12-27');

    expect(changed.otherDates.map(({ date }) => date)).toEqual(['', '2026-12-27']);
    expect(withoutDate(changed, 0).otherDates.map(({ date }) => date)).toEqual(['2026-12-27']);
    expect(changed.date).toBe('2026-12-19');
  });
});

describe('chosenDays', () => {
  it('lists the days filled in, once each and in order', () => {
    const sunday = { date: '2026-12-20', time: '10:00', endDate: '', endTime: '' };
    const otherDates = [sunday, { ...sunday, date: '' }, { ...sunday, date: '2026-12-06' }];
    const evening = { ...sunday, time: '19:00' };

    expect(
      chosenDays({ ...newEventValues('2026-12-13'), otherDates: [...otherDates, evening] }),
    ).toEqual(['2026-12-06', '2026-12-13', '2026-12-20']);
    expect(chosenDays(newEventValues())).toEqual([]);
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
      otherDates: [],
      repeat: NO_REPEAT,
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
      otherDates: [],
      repeat: NO_REPEAT,
    });
  });
});

describe('duplicateEventValues (BR61)', () => {
  const retreat = {
    id: 'event-1',
    ministryId: 'ministry-1',
    type: 'retreat',
    title: 'Retiro',
    startsAt: '2026-12-11T22:00:00.000Z',
    endDate: '2026-12-13',
    endTime: '16:00',
    timezone: 'America/Manaus',
    location: 'Casa de retiros',
    status: 'scheduled',
    version: 3,
  } as const;

  it('keeps everything but the days, which the person chooses', () => {
    expect(duplicateEventValues(retreat)).toEqual({
      ...eventFormValuesOf(retreat),
      date: '',
      endDate: '',
    });
    expect(duplicateEventValues(retreat)).toMatchObject({ time: '18:00', endTime: '16:00' });
  });
});

describe('eventTimezoneOptions', () => {
  it('offers the standard list for a known time zone', () => {
    expect(eventTimezoneOptions('America/Manaus', ptBR).map((zone) => zone.value)).toEqual(
      EVENT_TIMEZONES,
    );
  });

  it('keeps an unlisted time zone selectable so editing does not change it', () => {
    expect(eventTimezoneOptions('Europe/Lisbon', ptBR).at(-1)).toEqual({
      value: 'Europe/Lisbon',
      label: 'Europe/Lisbon',
    });
  });
});
