import { localDateOf, toUtcIso } from './local-time';
import type { EventType, MinistryEvent } from './types';

/** 0 é domingo e 6 é sábado, como em `Date.getUTCDay`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A semana do mês na repetição mensal por posição; -1 é a última. */
export type MonthWeek = 1 | 2 | 3 | 4 | -1;

export type RecurrencePattern =
  | { readonly frequency: 'daily'; readonly interval: number }
  | {
      readonly frequency: 'weekly';
      readonly interval: number;
      readonly weekdays: readonly Weekday[];
    }
  | { readonly frequency: 'monthly-day'; readonly interval: number; readonly monthDay: number }
  | {
      readonly frequency: 'monthly-weekday';
      readonly interval: number;
      readonly monthWeek: MonthWeek;
      readonly weekday: Weekday;
    }
  | { readonly frequency: 'yearly'; readonly interval: number };

export type RecurrenceEnd =
  | { readonly kind: 'never' }
  /** Último dia possível (AAAA-MM-DD), incluído. */
  | { readonly kind: 'until'; readonly until: string }
  | { readonly kind: 'count'; readonly count: number };

export interface RecurrenceRule {
  /** Primeiro dia possível (AAAA-MM-DD); só é ocorrência se combina com o padrão. */
  readonly startsOn: string;
  readonly pattern: RecurrencePattern;
  readonly end: RecurrenceEnd;
}

/** A regra com o horário local e o fuso das ocorrências. */
export interface RecurringSchedule {
  readonly rule: RecurrenceRule;
  /** HH:MM no fuso do local. */
  readonly startTime: string;
  readonly timezone: string;
}

export interface Occurrence {
  /** A data local que a regra deu (AAAA-MM-DD). */
  readonly date: string;
  /** Instante do início em ISO 8601 (UTC). */
  readonly startsAt: string;
}

/** A repetição como a API a entrega (ADR-043). */
export interface EventRecurrence {
  readonly id: string;
  readonly ministryId: string;
  readonly type: EventType;
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  /** HH:MM no fuso do local. */
  readonly startTime: string;
  readonly rule: RecurrenceRule;
  /** Instante (ISO 8601) em que alguém a encerrou ou a trocou por outra; `null` enquanto vale. */
  readonly endedAt: string | null;
  /** Avança a cada mudança; base da concorrência otimista (If-Match). */
  readonly version: number;
}

export type RecurrenceError = 'invalid-recurrence' | 'recurrence-without-occurrences';

/** Os tipos que se repetem: eventos de um dia com repertório próprio (BR42). */
export const RECURRING_EVENT_TYPES = [
  'mass',
  'rehearsal',
  'praise-adoration',
  'fellowship',
] as const satisfies readonly EventType[];

export const RECURRENCE_INTERVAL_MAX = 99;
export const RECURRENCE_COUNT_MAX = 500;
/** Repetições ativas por ministério (BR42). */
export const RECURRENCES_PER_MINISTRY_MAX = 30;
/** Até onde as ocorrências já existem como eventos (ADR-043). */
export const RECURRENCE_HORIZON_DAYS = 90;
export const MONTH_WEEKS = [1, 2, 3, 4, -1] as const satisfies readonly MonthWeek[];

/** Até onde se procura a primeira ocorrência de uma regra, como a anual de 29 de fevereiro. */
const SEARCH_YEARS = 10;
const DAYS_PER_WEEK = 7;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// As datas viram números de dias desde 1970-01-01 (uma quinta-feira): a conta não passa por fuso.
const MS_PER_DAY = 86_400_000;
const EPOCH_WEEKDAY = 4;

function dayNumber(date: string): number | null {
  const match = ISO_DATE.exec(date);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const time = Date.UTC(year, month - 1, day);
  const back = new Date(time);
  // 2027-02-30 viraria 2 de março: só vale a data que existe.
  if (back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) return null;
  return time / MS_PER_DAY;
}

const isoOf = (day: number) => new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
const weekdayOf = (day: number) =>
  (((day + EPOCH_WEEKDAY) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
const dayOf = (year: number, month: number, date: number) =>
  Date.UTC(year, month, date) / MS_PER_DAY;
const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

function addDays(date: string, days: number): string {
  return isoOf((dayNumber(date) ?? 0) + days);
}

/** O dia do mês da semana pedida: a primeira, a segunda… ou a última. */
function weekdayInMonth(year: number, month: number, week: MonthWeek, weekday: Weekday): number {
  if (week === -1) {
    const last = dayOf(year, month, daysInMonth(year, month));
    return last - ((weekdayOf(last) - weekday + DAYS_PER_WEEK) % DAYS_PER_WEEK);
  }
  const first = dayOf(year, month, 1);
  return first + ((weekday - weekdayOf(first) + DAYS_PER_WEEK) % DAYS_PER_WEEK) + (week - 1) * 7;
}

/**
 * As datas que combinam com o padrão, em ordem, do primeiro dia até `last`. Cada volta é um
 * período (dia, semana, mês ou ano); o fim pela data limita as voltas mesmo que nada combine.
 */
function* matchingDays(rule: RecurrenceRule, start: number, last: number): Generator<number> {
  const { pattern } = rule;
  const first = new Date(start * MS_PER_DAY);
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth();
  switch (pattern.frequency) {
    case 'daily':
      for (let day = start; day <= last; day += pattern.interval) yield day;
      return;
    case 'weekly': {
      const weekdays = [...pattern.weekdays].sort((a, b) => a - b);
      const step = pattern.interval * DAYS_PER_WEEK;
      for (let sunday = start - weekdayOf(start); sunday <= last; sunday += step) {
        for (const weekday of weekdays) {
          const day = sunday + weekday;
          if (day >= start && day <= last) yield day;
        }
      }
      return;
    }
    case 'monthly-day':
    case 'monthly-weekday':
      for (let offset = 0; dayOf(year, month + offset, 1) <= last; offset += pattern.interval) {
        const at = new Date(Date.UTC(year, month + offset, 1));
        const [y, m] = [at.getUTCFullYear(), at.getUTCMonth()];
        const day =
          pattern.frequency === 'monthly-day'
            ? pattern.monthDay <= daysInMonth(y, m)
              ? dayOf(y, m, pattern.monthDay)
              : null
            : weekdayInMonth(y, m, pattern.monthWeek, pattern.weekday);
        if (day !== null && day >= start && day <= last) yield day;
      }
      return;
    case 'yearly':
      for (let y = year; dayOf(y, 0, 1) <= last; y += pattern.interval) {
        // 29 de fevereiro só nos anos bissextos.
        if (first.getUTCDate() > daysInMonth(y, month)) continue;
        const day = dayOf(y, month, first.getUTCDate());
        if (day <= last) yield day;
      }
  }
}

/** As datas da regra do primeiro dia até `to`, respeitando o fim. */
function* occurrenceDays(rule: RecurrenceRule, to: number): Generator<number> {
  const start = dayNumber(rule.startsOn);
  if (start === null) return;
  const until = rule.end.kind === 'until' ? dayNumber(rule.end.until) : null;
  const last = until === null ? to : Math.min(to, until);
  let count = 0;
  for (const day of matchingDays(rule, start, last)) {
    if (rule.end.kind === 'count' && count >= rule.end.count) return;
    count += 1;
    yield day;
  }
}

/** As datas locais (AAAA-MM-DD) das ocorrências entre `from` e `to`, incluídos. */
export function occurrenceDates(rule: RecurrenceRule, from: string, to: string): string[] {
  const [first, last] = [dayNumber(from), dayNumber(to)];
  if (first === null || last === null) return [];
  return [...occurrenceDays(rule, last)].filter((day) => day >= first).map(isoOf);
}

const isWhole = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;
const isWeekday = (value: number) => isWhole(value, 0, 6);

function isValidPattern(pattern: RecurrencePattern): boolean {
  if (!isWhole(pattern.interval, 1, RECURRENCE_INTERVAL_MAX)) return false;
  switch (pattern.frequency) {
    case 'weekly':
      return (
        pattern.weekdays.length > 0 &&
        pattern.weekdays.every(isWeekday) &&
        new Set(pattern.weekdays).size === pattern.weekdays.length
      );
    case 'monthly-day':
      return isWhole(pattern.monthDay, 1, 31);
    case 'monthly-weekday':
      return (
        (MONTH_WEEKS as readonly number[]).includes(pattern.monthWeek) && isWeekday(pattern.weekday)
      );
    default:
      return true;
  }
}

function isValidEnd(end: RecurrenceEnd, start: number): boolean {
  switch (end.kind) {
    case 'never':
      return true;
    case 'until': {
      const until = dayNumber(end.until);
      return until !== null && until >= start;
    }
    case 'count':
      return isWhole(end.count, 1, RECURRENCE_COUNT_MAX);
  }
}

/** A regra que o formulário mandou; a que não acontece nunca também é recusada. */
export function checkRecurrenceRule(rule: RecurrenceRule): RecurrenceError | null {
  const start = dayNumber(rule.startsOn);
  if (start === null || !isValidPattern(rule.pattern) || !isValidEnd(rule.end, start)) {
    return 'invalid-recurrence';
  }
  const searchEnd = addDays(rule.startsOn, SEARCH_YEARS * 366);
  return occurrenceDates(rule, rule.startsOn, searchEnd).length > 0
    ? null
    : 'recurrence-without-occurrences';
}

/** O último dia (AAAA-MM-DD) em que as ocorrências já devem existir: 90 dias depois de hoje. */
export function generationHorizon(timezone: string, now: Date): string {
  return addDays(localDateOf(now.toISOString(), timezone), RECURRENCE_HORIZON_DAYS);
}

/**
 * Até onde procurar a próxima ocorrência. Ela pode estar a muitos anos, como na repetição a cada
 * 11 anos ou no 29 de fevereiro a cada 3 (12 anos depois); a volta mais longa, a do 29 de
 * fevereiro, é de até 8 vezes o intervalo, e dez anos por unidade do intervalo a cobrem.
 */
function nextSearchEnd(rule: RecurrenceRule, today: string): string {
  const from = rule.startsOn > today ? rule.startsOn : today;
  return addDays(from, SEARCH_YEARS * 366 * rule.pattern.interval);
}

/**
 * As ocorrências que já devem existir como eventos: as que ainda não começaram, até 90 dias à
 * frente no fuso da regra, e sempre a próxima, para a repetição anual aparecer (ADR-043).
 */
export function occurrencesDue(
  { rule, startTime, timezone }: RecurringSchedule,
  now: Date,
): Occurrence[] {
  const today = localDateOf(now.toISOString(), timezone);
  const notStarted = (date: string): Occurrence[] => {
    const startsAt = toUtcIso(date, startTime, timezone);
    return startsAt && Date.parse(startsAt) > now.getTime() ? [{ date, startsAt }] : [];
  };
  const due = occurrenceDates(rule, today, generationHorizon(timezone, now)).flatMap(notStarted);
  if (due.length > 0) return due;
  for (const date of occurrenceDates(rule, today, nextSearchEnd(rule, today))) {
    const [next] = notStarted(date);
    if (next) return [next];
  }
  return [];
}

/** A regra encerrada na véspera de `date`: as ocorrências dali em diante deixam de ser dela. */
export function endingBefore(rule: RecurrenceRule, date: string): RecurrenceRule {
  return { ...rule, end: { kind: 'until', until: addDays(date, -1) } };
}

/**
 * A regra a partir de `date`, para "Esta e as seguintes" (BR43). Na que termina depois de N
 * vezes, ficam só as que faltavam; `null` quando não faltava nenhuma.
 */
export function continuingFrom(rule: RecurrenceRule, date: string): RecurrenceRule | null {
  const continued = { ...rule, startsOn: date };
  if (rule.end.kind !== 'count') return continued;
  const before = occurrenceDates(rule, rule.startsOn, addDays(date, -1)).length;
  const left = rule.end.count - before;
  return left > 0 ? { ...continued, end: { kind: 'count', count: left } } : null;
}

export function isRecurringEventType(type: EventType): boolean {
  return (RECURRING_EVENT_TYPES as readonly EventType[]).includes(type);
}

/** O que a edição de "Só esta data" pode mudar numa ocorrência. */
export type OccurrenceEdit = Pick<MinistryEvent, 'title' | 'startsAt' | 'timezone' | 'location'>;

/**
 * A ocorrência editada em "Só esta data" deixa de seguir as mudanças da regra quando muda o
 * título, o horário ou o local; salva sem mudança, continua nela (BR43, ADR-043).
 */
export function detachesFromRule(
  occurrence: OccurrenceEdit & Pick<MinistryEvent, 'recurrenceId'>,
  edit: OccurrenceEdit,
): boolean {
  if (!occurrence.recurrenceId) return false;
  return (
    edit.title !== occurrence.title ||
    Date.parse(edit.startsAt) !== Date.parse(occurrence.startsAt) ||
    edit.timezone !== occurrence.timezone ||
    edit.location !== occurrence.location
  );
}
