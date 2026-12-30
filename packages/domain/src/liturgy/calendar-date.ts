/** Datas locais "AAAA-MM-DD", calculadas em UTC para não depender do fuso de quem roda. */
const DAY_IN_MS = 86_400_000;

const toTime = (date: string) => Date.parse(`${date}T00:00:00.000Z`);

export const calendarDate = (year: number, month: number, day: number): string =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);

export const addDays = (date: string, days: number): string =>
  new Date(toTime(date) + days * DAY_IN_MS).toISOString().slice(0, 10);

/** Dias de `from` até `to`; negativo se `to` vem antes. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((toTime(to) - toTime(from)) / DAY_IN_MS);

/** 0 é domingo. */
export const weekday = (date: string): number => new Date(toTime(date)).getUTCDay();

/** O domingo da data ou o primeiro depois dela. */
export const sundayFrom = (date: string): string => addDays(date, (7 - weekday(date)) % 7);

export const yearOf = (date: string): number => Number(date.slice(0, 4));
