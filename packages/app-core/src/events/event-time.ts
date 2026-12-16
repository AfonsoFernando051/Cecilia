import type { Messages } from '@missa/i18n';
import { localDateOf, localTimeOf, toUtcIso } from '@missa/domain';

export { localDateOf, localTimeOf, toUtcIso };

/** O ano do instante no fuso informado. */
const yearIn = (date: Date, timezone: string) =>
  Number(localDateOf(date.toISOString(), timezone).slice(0, 4));

function dayText(
  date: Date,
  timezone: string,
  currentYear: number | undefined,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(yearIn(date, timezone) !== currentYear ? { year: 'numeric' } : {}),
  }).format(date);
}

/**
 * "Domingo, 6 de dezembro"; com o ano quando não é o de `now`, no fuso do evento. Com
 * `endDate`, o período: "Sexta-feira, 11 de dezembro a domingo, 13 de dezembro".
 */
export function formatEventDate(
  startsAt: string,
  timezone: string,
  now: Date,
  endDate: string | null,
  t: Messages,
): string {
  const currentYear = yearIn(now, timezone);
  const text = dayText(new Date(startsAt), timezone, currentYear, t.locale);
  const first = `${text.charAt(0).toLocaleUpperCase(t.locale)}${text.slice(1)}`;
  if (endDate === null || endDate === localDateOf(startsAt, timezone)) return first;
  // O último dia já é uma data local: meio-dia UTC, lido em UTC, não muda de dia.
  const last = dayText(new Date(`${endDate}T12:00:00Z`), 'UTC', currentYear, t.locale);
  return t.events.period(first, last);
}

export interface EventDateParts {
  readonly weekday: string;
  readonly day: string;
  readonly month: string;
  /** Só quando não é o ano de `now`. */
  readonly year: string | null;
}

/**
 * A data do evento em partes curtas, para ser lida de relance como numa folhinha. Com `endDate`
 * (o retiro), o período: "18–20", "sex–dom" e, se passa de um mês ao outro, "dez–jan".
 */
export function eventDateParts(
  startsAt: string,
  timezone: string,
  now: Date,
  t: Messages,
  endDate: string | null = null,
): EventDateParts {
  const short = (instant: Date, zone: string) => {
    const part = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(t.locale, { timeZone: zone, ...options })
        .format(instant)
        .replace('.', '');
    return {
      weekday: part({ weekday: 'short' }),
      day: part({ day: 'numeric' }),
      month: part({ month: 'short' }),
    };
  };
  const date = new Date(startsAt);
  const startYear = yearIn(date, timezone);
  const year = startYear === yearIn(now, timezone) ? null : String(startYear);
  const first = short(date, timezone);
  if (endDate === null || endDate === localDateOf(startsAt, timezone)) return { ...first, year };
  // O último dia já é uma data local: meio-dia UTC, lido em UTC, não muda de dia.
  const last = short(new Date(`${endDate}T12:00:00Z`), 'UTC');
  const span = (from: string, to: string) => (from === to ? from : `${from}–${to}`);
  return {
    weekday: `${first.weekday}–${last.weekday}`,
    day: `${first.day}–${last.day}`,
    month: span(first.month, last.month),
    year,
  };
}

export function formatEventTime(startsAt: string, timezone: string, t: Messages): string {
  return new Intl.DateTimeFormat(t.locale, {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(startsAt));
}

/** "19:00", ou "19:00, término às 16:00" quando há horário de término. */
export function formatEventHours(
  startsAt: string,
  timezone: string,
  endTime: string | null,
  t: Messages,
): string {
  const start = formatEventTime(startsAt, timezone, t);
  return endTime ? t.events.hoursWithEnd(start, endTime) : start;
}

/** Data e hora locais de um instante, como "7 de dezembro às 09:00". */
export function formatInstant(instant: string, timezone: string, t: Messages): string {
  return new Intl.DateTimeFormat(t.locale, {
    timeZone: timezone,
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant));
}

/** Data de um instante no fuso do aparelho, só com números. */
export function formatShortDate(instant: string, t: Messages): string {
  return new Intl.DateTimeFormat(t.locale).format(new Date(instant));
}

/** Data e hora curtas de um instante no fuso do aparelho. */
export function formatShortDateTime(instant: string, t: Messages): string {
  return new Intl.DateTimeFormat(t.locale, { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(instant),
  );
}
