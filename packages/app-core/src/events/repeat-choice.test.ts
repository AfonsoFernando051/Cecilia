import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import {
  customRepeat,
  describeRecurrence,
  monthlyByOn,
  monthlyChoices,
  NO_REPEAT,
  repeatOptions,
  repeatRuleOf,
  repeatValuesOf,
  validateRepeat,
  type RepeatValues,
} from './repeat-choice';

/** 01/01/2027 é a primeira sexta-feira do mês; 29/01, a última. */
const FIRST_FRIDAY = '2027-01-01';
const LAST_FRIDAY = '2027-01-29';
/** 28/02/2027 é o quarto domingo do mês e também o último. */
const FOURTH_AND_LAST_SUNDAY = '2027-02-28';
const LAST_SUNDAYS = {
  startsOn: '2027-01-31',
  pattern: { frequency: 'monthly-weekday', interval: 1, monthWeek: -1, weekday: 0 },
  end: { kind: 'never' },
} as const;

const chosen = (choice: RepeatValues['choice']): RepeatValues => ({ ...NO_REPEAT, choice });

describe('repeatOptions', () => {
  it('offers the usual repetitions of the chosen date, like Google Calendar', () => {
    expect(repeatOptions(FIRST_FRIDAY, ptBR)).toEqual([
      { value: 'none', label: 'Não se repete' },
      { value: 'weekly', label: 'Toda semana na sexta-feira' },
      { value: 'monthly-weekday', label: 'Todo mês na primeira sexta-feira' },
      { value: 'monthly-day', label: 'Todo mês no dia 1' },
      { value: 'daily', label: 'Todos os dias' },
      { value: 'yearly', label: 'Todo ano em 1 de janeiro' },
      { value: 'custom', label: 'Personalizar…' },
    ]);
  });

  it('calls the fifth week of the month the last one', () => {
    expect(repeatOptions(LAST_FRIDAY, ptBR)[2]?.label).toBe('Todo mês na última sexta-feira');
    expect(repeatOptions('2027-01-03', ptBR)[2]?.label).toBe('Todo mês no primeiro domingo');
  });

  it('offers no repetition before a date is chosen', () => {
    expect(repeatOptions('', ptBR)).toEqual([{ value: 'none', label: 'Não se repete' }]);
  });
});

describe('monthlyChoices', () => {
  it('offers the same day or the same position in the month', () => {
    expect(monthlyChoices('2026-12-18', ptBR)).toEqual([
      { value: 'day', label: 'No dia 18' },
      { value: 'position', label: 'Na terceira sexta-feira' },
    ]);
    expect(monthlyChoices('2027-01-31', ptBR)[1]?.label).toBe('No último domingo');
  });

  it('also offers the last weekday when the date is both the fourth and the last', () => {
    expect(monthlyChoices(FOURTH_AND_LAST_SUNDAY, ptBR)).toEqual([
      { value: 'day', label: 'No dia 28' },
      { value: 'position', label: 'No quarto domingo' },
      { value: 'last', label: 'No último domingo' },
    ]);
    expect(monthlyChoices('2027-01-31', ptBR).map(({ value }) => value)).toEqual(['day', 'last']);
  });
});

describe('monthlyByOn', () => {
  it('keeps the choice the date offers, after the date changes', () => {
    expect(monthlyByOn('last', '2027-02-14')).toBe('position');
    expect(monthlyByOn('position', '2027-01-31')).toBe('last');
    expect(monthlyByOn('last', FOURTH_AND_LAST_SUNDAY)).toBe('last');
  });
});

describe('repeatRuleOf', () => {
  it('does not repeat by default', () => {
    expect(repeatRuleOf(NO_REPEAT, FIRST_FRIDAY)).toBeNull();
  });

  it('turns a usual repetition into a rule that never ends, from the chosen date', () => {
    expect(repeatRuleOf(chosen('weekly'), FIRST_FRIDAY)).toEqual({
      startsOn: FIRST_FRIDAY,
      pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
      end: { kind: 'never' },
    });
    expect(repeatRuleOf(chosen('monthly-weekday'), LAST_FRIDAY)?.pattern).toEqual({
      frequency: 'monthly-weekday',
      interval: 1,
      monthWeek: -1,
      weekday: 5,
    });
    expect(repeatRuleOf(chosen('monthly-day'), LAST_FRIDAY)?.pattern).toEqual({
      frequency: 'monthly-day',
      interval: 1,
      monthDay: 29,
    });
    expect(repeatRuleOf(chosen('yearly'), FIRST_FRIDAY)?.pattern).toEqual({
      frequency: 'yearly',
      interval: 1,
    });
  });

  it('turns a custom repetition into its rule, with the end the person chose', () => {
    const everyOtherWeek = {
      ...customRepeat(FIRST_FRIDAY),
      interval: '2',
      weekdays: [0, 5] as const,
      endKind: 'count' as const,
      count: '10',
    };
    expect(repeatRuleOf(everyOtherWeek, FIRST_FRIDAY)).toEqual({
      startsOn: FIRST_FRIDAY,
      pattern: { frequency: 'weekly', interval: 2, weekdays: [0, 5] },
      end: { kind: 'count', count: 10 },
    });
    const monthly = {
      ...customRepeat(FIRST_FRIDAY),
      frequency: 'monthly' as const,
      monthlyBy: 'position' as const,
      endKind: 'until' as const,
      until: '2027-12-31',
    };
    expect(repeatRuleOf(monthly, FIRST_FRIDAY)).toMatchObject({
      pattern: { frequency: 'monthly-weekday', interval: 1, monthWeek: 1, weekday: 5 },
      end: { kind: 'until', until: '2027-12-31' },
    });
  });

  it('starts the custom repetition on the weekday of the chosen date', () => {
    expect(customRepeat(FIRST_FRIDAY)).toMatchObject({
      choice: 'custom',
      frequency: 'weekly',
      interval: '1',
      weekdays: [5],
      endKind: 'never',
    });
  });
});

describe('validateRepeat', () => {
  it('accepts a usual repetition without looking at the custom fields', () => {
    expect(validateRepeat(chosen('weekly'), FIRST_FRIDAY, ptBR)).toEqual({});
  });

  it('tells what is missing in a custom repetition', () => {
    const custom = customRepeat(FIRST_FRIDAY);
    expect(validateRepeat({ ...custom, interval: '0', weekdays: [] }, FIRST_FRIDAY, ptBR)).toEqual({
      interval: 'Informe de 1 a 99.',
      weekdays: 'Escolha ao menos um dia.',
    });
    expect(validateRepeat({ ...custom, interval: '1,5' }, FIRST_FRIDAY, ptBR).interval).toBe(
      'Informe de 1 a 99.',
    );
    expect(
      validateRepeat({ ...custom, endKind: 'until', until: '' }, FIRST_FRIDAY, ptBR).until,
    ).toBe('Informe o último dia.');
    expect(
      validateRepeat({ ...custom, endKind: 'until', until: '2026-12-31' }, FIRST_FRIDAY, ptBR)
        .until,
    ).toBe('O último dia não pode ser antes do início.');
    expect(
      validateRepeat({ ...custom, endKind: 'count', count: '501' }, FIRST_FRIDAY, ptBR).count,
    ).toBe('Informe de 1 a 500 vezes.');
  });
});

describe('describeRecurrence', () => {
  const at = (rule: Parameters<typeof describeRecurrence>[0]['rule']) =>
    describeRecurrence({ rule, startTime: '17:00' }, ptBR);

  it('speaks the repetition, the time and the end', () => {
    expect(
      at({
        startsOn: FIRST_FRIDAY,
        pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
        end: { kind: 'never' },
      }),
    ).toBe('Toda semana na sexta-feira, às 17:00');
    expect(
      at({
        startsOn: FIRST_FRIDAY,
        pattern: { frequency: 'weekly', interval: 2, weekdays: [5, 0, 3] },
        end: { kind: 'until', until: '2027-06-30' },
      }),
    ).toBe(
      'A cada 2 semanas no domingo, na quarta-feira e na sexta-feira, às 17:00, até 30 de junho de 2027',
    );
    expect(
      at({
        startsOn: FIRST_FRIDAY,
        pattern: { frequency: 'monthly-weekday', interval: 1, monthWeek: 1, weekday: 0 },
        end: { kind: 'count', count: 6 },
      }),
    ).toBe('Todo mês no primeiro domingo, às 17:00, 6 vezes');
    expect(
      at({
        startsOn: FIRST_FRIDAY,
        pattern: { frequency: 'monthly-day', interval: 3, monthDay: 15 },
        end: { kind: 'never' },
      }),
    ).toBe('A cada 3 meses no dia 15, às 17:00');
    expect(
      at({
        startsOn: '2027-12-08',
        pattern: { frequency: 'yearly', interval: 1 },
        end: { kind: 'never' },
      }),
    ).toBe('Todo ano em 8 de dezembro, às 17:00');
    expect(
      at({
        startsOn: FIRST_FRIDAY,
        pattern: { frequency: 'daily', interval: 2 },
        end: { kind: 'never' },
      }),
    ).toBe('A cada 2 dias, às 17:00');
  });
});

describe('repeatValuesOf', () => {
  it('keeps a rule of the last weekday on a date that is also the fourth', () => {
    const values = repeatValuesOf(LAST_SUNDAYS, FOURTH_AND_LAST_SUNDAY);

    expect(values).toMatchObject({ choice: 'custom', frequency: 'monthly', monthlyBy: 'last' });
    expect(repeatRuleOf(values, FOURTH_AND_LAST_SUNDAY)?.pattern).toEqual(LAST_SUNDAYS.pattern);
  });

  it('leaves in a rule with a number of times only the ones still to come', () => {
    const tenFridays = {
      startsOn: FIRST_FRIDAY,
      pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
      end: { kind: 'count', count: 10 },
    } as const;

    // 05/02/2027 é a sexta ocorrência: faltam esta e mais quatro.
    expect(repeatValuesOf(tenFridays, '2027-02-05')).toMatchObject({
      endKind: 'count',
      count: '5',
    });
  });

  it('shows a rule that matches a usual repetition of the date as that repetition', () => {
    const rule = repeatRuleOf(chosen('monthly-weekday'), FIRST_FRIDAY);
    if (!rule) throw new Error('Missing rule');
    expect(repeatValuesOf(rule, FIRST_FRIDAY).choice).toBe('monthly-weekday');
  });

  it('shows any other rule as a custom one with its fields', () => {
    const values = repeatValuesOf(
      {
        startsOn: FIRST_FRIDAY,
        pattern: { frequency: 'weekly', interval: 2, weekdays: [0, 5] },
        end: { kind: 'count', count: 8 },
      },
      FIRST_FRIDAY,
    );
    expect(values).toMatchObject({
      choice: 'custom',
      frequency: 'weekly',
      interval: '2',
      weekdays: [0, 5],
      endKind: 'count',
      count: '8',
    });
    expect(repeatRuleOf(values, FIRST_FRIDAY)?.pattern).toEqual({
      frequency: 'weekly',
      interval: 2,
      weekdays: [0, 5],
    });
  });
});
