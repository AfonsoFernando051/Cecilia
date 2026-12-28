import { describe, expect, it } from 'vitest';
import { interfaceMessages as t, rosterFunctionNames } from './index';

describe('the roster', () => {
  it('counts the answers', () => {
    expect([t.roster.summary.going(1), t.roster.summary.going(2)]).toEqual(['1 vai', '2 vão']);
    expect([t.roster.summary.not_going(1), t.roster.summary.not_going(3)]).toEqual([
      '1 não vai',
      '3 não vão',
    ]);
    expect(t.roster.summary.pending(4)).toBe('4 sem resposta');
  });

  it('names the functions of a person on one line, the created ones as written', () => {
    expect(
      rosterFunctionNames({ functions: ['voice', 'guitar'], customFunctions: ['Sanfona'] }, t),
    ).toBe('Voz, Violão, Sanfona');
  });

  it('names whose actions and functions they are, and the reason', () => {
    expect(t.roster.actionsOf('Bruno')).toBe('Ações de Bruno na escala');
    expect(t.roster.changeOf('Bruno')).toBe('Funções de Bruno');
    expect(t.roster.reasonIs('Viagem')).toBe('Motivo: Viagem');
  });

  it('notices name only the event and when', () => {
    for (const { body } of Object.values(t.server.reminders.roster))
      expect(body('Missa das 17h', 'sábado, às 17h')).toMatch(/^Missa das 17h, sábado, às 17h\. /);
  });
});
