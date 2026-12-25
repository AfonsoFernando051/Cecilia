import { addDays, weekday } from '../liturgy/calendar-date';

export { addDays };

/** A segunda-feira da semana da data (AAAA-MM-DD); o domingo fecha a semana. */
export const mondayOf = (date: string): string => addDays(date, -((weekday(date) + 6) % 7));
