import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { eventDateParts } from './event-time';

const NOW = new Date('2026-12-14T12:00:00.000Z');

describe('eventDateParts', () => {
  it('splits the date in the timezone of the event, with short names and no dots', () => {
    // 01:00 UTC de segunda ainda é domingo em São Paulo.
    const parts = eventDateParts('2026-12-21T01:00:00.000Z', 'America/Sao_Paulo', NOW, ptBR);

    expect(parts).toEqual({ weekday: 'dom', day: '20', month: 'dez', year: null });
  });

  it('tells the year only when it is not the current one', () => {
    const parts = eventDateParts('2027-01-10T13:00:00.000Z', 'America/Sao_Paulo', NOW, ptBR);

    expect(parts).toEqual({ weekday: 'dom', day: '10', month: 'jan', year: '2027' });
  });

  it('shows the days of a retreat as a period', () => {
    const parts = eventDateParts(
      '2026-12-18T11:00:00.000Z',
      'America/Sao_Paulo',
      NOW,
      ptBR,
      '2026-12-20',
    );

    expect(parts).toEqual({ weekday: 'sex–dom', day: '18–20', month: 'dez', year: null });
  });

  it('names both months when the period goes into the next one', () => {
    const parts = eventDateParts(
      '2026-12-30T11:00:00.000Z',
      'America/Sao_Paulo',
      NOW,
      ptBR,
      '2027-01-02',
    );

    expect(parts).toEqual({ weekday: 'qua–sáb', day: '30–2', month: 'dez–jan', year: null });
  });

  it('keeps a single day when the period ends on the day it starts', () => {
    const parts = eventDateParts(
      '2026-12-18T11:00:00.000Z',
      'America/Sao_Paulo',
      NOW,
      ptBR,
      '2026-12-18',
    );

    expect(parts).toEqual({ weekday: 'sex', day: '18', month: 'dez', year: null });
  });
});
