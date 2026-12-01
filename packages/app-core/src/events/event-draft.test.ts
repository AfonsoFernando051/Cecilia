import { describe, expect, it } from 'vitest';
import { EVENT_TIMEZONES, validateEventDraft } from './event-draft';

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
