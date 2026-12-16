import {
  continuingFrom,
  RECURRENCE_COUNT_MAX,
  RECURRENCE_INTERVAL_MAX,
  type MonthWeek,
  type RecurrenceEnd,
  type RecurrencePattern,
  type RecurrenceRule,
  type Weekday,
} from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { formatDayAndMonth } from '../calendar/month-grid';
import { isIsoDate } from './numeric-date';

/** As repetições oferecidas direto, calculadas da data escolhida, como no Google Agenda. */
export type RepeatPreset = 'weekly' | 'monthly-weekday' | 'monthly-day' | 'daily' | 'yearly';
export type RepeatFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

/** O campo "Repetir" e o "Personalizar…", como a pessoa preenche (BR42). */
export interface RepeatValues {
  readonly choice: 'none' | RepeatPreset | 'custom';
  /** Os campos abaixo só valem no "Personalizar…". */
  readonly frequency: RepeatFrequency;
  readonly interval: string;
  readonly weekdays: readonly Weekday[];
  /**
   * No mês: no mesmo dia (dia 15), na mesma posição (primeiro domingo) ou no último daquele dia da
   * semana, quando a data é o último dele no mês.
   */
  readonly monthlyBy: 'day' | 'position' | 'last';
  readonly endKind: RecurrenceEnd['kind'];
  /** AAAA-MM-DD, incluído. */
  readonly until: string;
  readonly count: string;
}

export type RepeatErrors = Partial<Record<'interval' | 'weekdays' | 'until' | 'count', string>>;

export interface RepeatOption {
  readonly value: RepeatValues['choice'];
  readonly label: string;
}

export const NO_REPEAT: RepeatValues = {
  choice: 'none',
  frequency: 'weekly',
  interval: '1',
  weekdays: [],
  monthlyBy: 'day',
  endKind: 'never',
  until: '',
  count: '10',
};

const PRESETS: readonly RepeatPreset[] = [
  'weekly',
  'monthly-weekday',
  'monthly-day',
  'daily',
  'yearly',
];
const WHOLE_NUMBER = /^\d+$/;
const NEVER: RecurrenceEnd = { kind: 'never' };

const dayOfMonth = (date: string) => Number(date.slice(8, 10));
const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() as Weekday;
const byDay = (a: Weekday, b: Weekday) => a - b;

const weekOfMonth = (date: string) => Math.ceil(dayOfMonth(date) / 7);

/** A semana do mês em que a data cai; a quinta, que nem todo mês tem, vira a última. */
function monthWeekOf(date: string): MonthWeek {
  const week = weekOfMonth(date);
  return week >= 5 ? -1 : (week as MonthWeek);
}

/** Se a data é o último daquele dia da semana no mês, como o 4º domingo que também é o último. */
function isLastOfMonth(date: string): boolean {
  const [year, month] = [Number(date.slice(0, 4)), Number(date.slice(5, 7))];
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return dayOfMonth(date) + 7 > daysInMonth;
}

/**
 * A escolha do mês que a data oferece: a posição na quinta semana é a última, e a última só vale
 * na data que é a última. Assim a escolha segue certa quando a data muda depois.
 */
export function monthlyByOn(
  monthlyBy: RepeatValues['monthlyBy'],
  date: string,
): RepeatValues['monthlyBy'] {
  if (monthlyBy === 'day') return 'day';
  if (weekOfMonth(date) >= 5) return 'last';
  return monthlyBy === 'last' && !isLastOfMonth(date) ? 'position' : monthlyBy;
}

function presetPattern(preset: RepeatPreset, date: string): RecurrencePattern {
  switch (preset) {
    case 'weekly':
      return { frequency: 'weekly', interval: 1, weekdays: [weekdayOf(date)] };
    case 'monthly-weekday':
      return {
        frequency: 'monthly-weekday',
        interval: 1,
        monthWeek: monthWeekOf(date),
        weekday: weekdayOf(date),
      };
    case 'monthly-day':
      return { frequency: 'monthly-day', interval: 1, monthDay: dayOfMonth(date) };
    case 'daily':
      return { frequency: 'daily', interval: 1 };
    case 'yearly':
      return { frequency: 'yearly', interval: 1 };
  }
}

function customPattern(values: RepeatValues, date: string): RecurrencePattern {
  const interval = Number(values.interval);
  switch (values.frequency) {
    case 'daily':
      return { frequency: 'daily', interval };
    case 'weekly':
      return { frequency: 'weekly', interval, weekdays: [...values.weekdays].sort(byDay) };
    case 'monthly': {
      const by = monthlyByOn(values.monthlyBy, date);
      if (by === 'day') return { frequency: 'monthly-day', interval, monthDay: dayOfMonth(date) };
      return {
        frequency: 'monthly-weekday',
        interval,
        monthWeek: by === 'last' ? -1 : monthWeekOf(date),
        weekday: weekdayOf(date),
      };
    }
    case 'yearly':
      return { frequency: 'yearly', interval };
  }
}

function customEnd({ endKind, until, count }: RepeatValues): RecurrenceEnd {
  if (endKind === 'until') return { kind: 'until', until };
  if (endKind === 'count') return { kind: 'count', count: Number(count) };
  return NEVER;
}

/** "Toda semana na sexta-feira", sem o horário. */
function describePattern(pattern: RecurrencePattern, startsOn: string, t: Messages): string {
  const words = t.events.recurrence;
  switch (pattern.frequency) {
    case 'daily':
      return words.daily(pattern.interval);
    case 'weekly':
      return words.weekly(
        pattern.interval,
        words.list([...pattern.weekdays].sort(byDay).map((day) => words.onWeekday(day))),
      );
    case 'monthly-day':
      return words.monthlyDay(pattern.interval, pattern.monthDay);
    case 'monthly-weekday':
      return words.monthlyPosition(
        pattern.interval,
        words.onPosition(pattern.monthWeek, pattern.weekday),
      );
    case 'yearly':
      return words.yearly(pattern.interval, formatDayAndMonth(startsOn, t));
  }
}

/** As opções do "Repetir" para a data escolhida; sem data, só "Não se repete". */
export function repeatOptions(date: string, t: Messages): RepeatOption[] {
  const none = { value: 'none', label: t.events.recurrence.none } as const;
  if (!isIsoDate(date)) return [none];
  return [
    none,
    ...PRESETS.map((preset) => ({
      value: preset,
      label: describePattern(presetPattern(preset, date), date, t),
    })),
    { value: 'custom', label: t.events.recurrence.custom },
  ];
}

/**
 * No "Personalizar…" mensal: no mesmo dia, na mesma posição da data ou, quando ela é a última
 * daquele dia da semana, no último, como no Google Agenda.
 */
export function monthlyChoices(
  date: string,
  t: Messages,
): readonly { readonly value: RepeatValues['monthlyBy']; readonly label: string }[] {
  const words = t.events.recurrence;
  const capitalized = (text: string) =>
    `${text.charAt(0).toLocaleUpperCase(t.locale)}${text.slice(1)}`;
  const week = weekOfMonth(date);
  return [
    { value: 'day', label: words.monthlyOnDay(dayOfMonth(date)) },
    ...(week <= 4
      ? [
          {
            value: 'position' as const,
            label: capitalized(words.onPosition(week as MonthWeek, weekdayOf(date))),
          },
        ]
      : []),
    ...(isLastOfMonth(date)
      ? [{ value: 'last' as const, label: capitalized(words.onPosition(-1, weekdayOf(date))) }]
      : []),
  ];
}

/** O "Personalizar…" começa toda semana, no dia da semana da data, sem fim. */
export function customRepeat(date: string): RepeatValues {
  return {
    ...NO_REPEAT,
    choice: 'custom',
    weekdays: isIsoDate(date) ? [weekdayOf(date)] : [],
  };
}

/** A regra que começa na data escolhida; `null` quando não se repete. */
export function repeatRuleOf(values: RepeatValues, date: string): RecurrenceRule | null {
  if (values.choice === 'none') return null;
  if (values.choice === 'custom') {
    return { startsOn: date, pattern: customPattern(values, date), end: customEnd(values) };
  }
  return { startsOn: date, pattern: presetPattern(values.choice, date), end: NEVER };
}

const inRange = (text: string, max: number) =>
  WHOLE_NUMBER.test(text) && Number(text) >= 1 && Number(text) <= max;

/** O que falta ou não fecha no "Personalizar…"; as outras escolhas já vêm certas. */
export function validateRepeat(values: RepeatValues, date: string, t: Messages): RepeatErrors {
  if (values.choice !== 'custom') return {};
  const words = t.events.recurrence;
  const errors: RepeatErrors = {};
  if (!inRange(values.interval, RECURRENCE_INTERVAL_MAX)) errors.interval = words.invalidInterval;
  if (values.frequency === 'weekly' && values.weekdays.length === 0) {
    errors.weekdays = words.missingWeekdays;
  }
  if (values.endKind === 'until') {
    if (!isIsoDate(values.until)) errors.until = words.missingUntil;
    else if (isIsoDate(date) && values.until < date) errors.until = words.untilBeforeStart;
  }
  if (values.endKind === 'count' && !inRange(values.count, RECURRENCE_COUNT_MAX)) {
    errors.count = words.invalidCount;
  }
  return errors;
}

/** "Toda semana na sexta-feira, às 17:00, até 30 de junho de 2027". */
export function describeRecurrence(
  { rule, startTime }: { readonly rule: RecurrenceRule; readonly startTime: string },
  t: Messages,
): string {
  const words = t.events.recurrence;
  const summary = words.at(describePattern(rule.pattern, rule.startsOn, t), startTime);
  switch (rule.end.kind) {
    case 'never':
      return summary;
    case 'until':
      return words.until(summary, longDate(rule.end.until, t));
    case 'count':
      return words.times(summary, rule.end.count);
  }
}

function longDate(date: string, t: Messages): string {
  return new Intl.DateTimeFormat(t.locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

const samePattern = (a: RecurrencePattern, b: RecurrencePattern) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Para mudar a repetição a partir de `date`, a data que a regra deu à ocorrência: a escolha que a
 * regra é, ou o "Personalizar…". Na que termina depois de N vezes, ficam só as que faltam.
 */
export function repeatValuesOf(rule: RecurrenceRule, date: string): RepeatValues {
  if (rule.end.kind === 'never') {
    const preset = PRESETS.find((option) => samePattern(presetPattern(option, date), rule.pattern));
    if (preset) return { ...NO_REPEAT, choice: preset };
  }
  const { pattern, end } = rule;
  const left = continuingFrom(rule, date)?.end;
  return {
    ...customRepeat(date),
    frequency: frequencyOf(pattern),
    interval: String(pattern.interval),
    ...(pattern.frequency === 'weekly' ? { weekdays: pattern.weekdays } : {}),
    monthlyBy: monthlyByOn(monthlyByOf(pattern), date),
    endKind: end.kind,
    ...(end.kind === 'until' ? { until: end.until } : {}),
    ...(end.kind === 'count'
      ? { count: String(left?.kind === 'count' ? left.count : end.count) }
      : {}),
  };
}

function monthlyByOf(pattern: RecurrencePattern): RepeatValues['monthlyBy'] {
  if (pattern.frequency !== 'monthly-weekday') return 'day';
  return pattern.monthWeek === -1 ? 'last' : 'position';
}

function frequencyOf({ frequency }: RecurrencePattern): RepeatFrequency {
  if (frequency === 'monthly-day' || frequency === 'monthly-weekday') return 'monthly';
  return frequency;
}
