import { interfaceMessages } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { reminderText } from './reminder-text';

// Sábado, 19 de dezembro de 2026, às 17h em São Paulo.
const event = {
  id: 'event-1',
  title: 'Missa das 17h',
  startsAt: new Date('2026-12-19T20:00:00.000Z'),
  timezone: 'America/Sao_Paulo',
};

const text = (notice: Parameters<typeof reminderText>[0]) =>
  reminderText(notice, interfaceMessages);

describe('reminderText', () => {
  it('says which setlist is still unpublished, with the day and time where the event happens', () => {
    expect(text({ kind: 'setlist', event })).toEqual({
      title: 'Repertório por publicar',
      body: 'O repertório de Missa das 17h de sábado, 19 de dezembro, às 17h ainda não foi publicado.',
    });
  });

  it('uses the time zone of the place, not the server one', () => {
    const inManaus = { ...event, timezone: 'America/Manaus' };

    expect(text({ kind: 'setlist', event: inManaus }).body).toContain(
      'sábado, 19 de dezembro, às 16h',
    );
  });

  it('keeps the minutes of a time that is not on the hour', () => {
    const halfPast = { ...event, startsAt: new Date('2026-12-20T12:30:00.000Z') };

    expect(text({ kind: 'setlist', event: halfPast }).body).toContain(
      'domingo, 20 de dezembro, às 9h30',
    );
  });

  it('names a weekday the short way people say it', () => {
    const friday = { ...event, startsAt: new Date('2026-12-18T20:00:00.000Z') };

    expect(text({ kind: 'setlist', event: friday }).body).toContain('de sexta, 18 de dezembro');
  });

  it.each([
    [15, 'Missa das 17h começa em 15 minutos'],
    [30, 'Missa das 17h começa em 30 minutos'],
    [60, 'Missa das 17h começa em 1 hora'],
    [120, 'Missa das 17h começa em 2 horas'],
    [180, 'Missa das 17h começa em 3 horas'],
    [1440, 'Missa das 17h começa amanhã'],
  ])('announces the start %i minutes before as "%s"', (leadMinutes, title) => {
    expect(text({ kind: 'start', event, leadMinutes })).toEqual({
      title,
      body: 'Sábado, 19 de dezembro, às 17h',
    });
  });

  it('asks who is on the roster for an answer, without the ministry or the names', () => {
    const body = 'Missa das 17h, sábado, 19 de dezembro, às 17h. Responda se você vai.';

    expect(text({ kind: 'roster-assigned', event })).toEqual({
      title: 'Você está na escala',
      body,
    });
    expect(text({ kind: 'roster-reminder', event })).toEqual({
      title: 'Falta responder à escala',
      body,
    });
  });

  it('says that the date changed and asks for a new answer', () => {
    expect(text({ kind: 'roster-rescheduled', event })).toEqual({
      title: 'A data do evento mudou',
      body: 'Missa das 17h, sábado, 19 de dezembro, às 17h. Responda de novo se você vai.',
    });
  });

  it('says that someone cannot go, without saying who or why', () => {
    expect(text({ kind: 'roster-declined', event })).toEqual({
      title: 'Alguém da escala não pode ir',
      body: 'Missa das 17h, sábado, 19 de dezembro, às 17h. Abra o evento para ver quem.',
    });
  });
});
