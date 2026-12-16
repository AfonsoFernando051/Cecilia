import { SETLIST_LEAD_DAYS, SETLIST_REPEAT_HOURS, START_LEAD_MINUTES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { ptBR } from './locales/pt-BR';

const t = ptBR.notifications;

describe('the reminder choices in the Profile (BR44)', () => {
  it('names each lead of the setlist reminder', () => {
    expect(SETLIST_LEAD_DAYS.map(t.daysBefore)).toEqual([
      '1 dia antes',
      '2 dias antes',
      '3 dias antes',
      '5 dias antes',
      '7 dias antes',
    ]);
  });

  it('names each repetition, with "once" for no repetition', () => {
    expect(SETLIST_REPEAT_HOURS.map(t.repeats)).toEqual([
      'Uma vez',
      'A cada 12 horas',
      'Todo dia',
      'A cada 2 dias',
    ]);
  });

  it('names each lead of the start warning in the largest whole unit', () => {
    expect(START_LEAD_MINUTES.map(t.minutesBefore)).toEqual([
      '15 minutos antes',
      '30 minutos antes',
      '1 hora antes',
      '2 horas antes',
      '3 horas antes',
      '1 dia antes',
    ]);
  });
});
