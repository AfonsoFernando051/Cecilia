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
});
