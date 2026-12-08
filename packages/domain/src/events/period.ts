import type { MinistryEvent } from './types';

type EventPeriod = Pick<MinistryEvent, 'type' | 'startsAt' | 'timezone' | 'endDate'>;

type PeriodError = 'end-date-required' | 'end-before-start' | 'end-date-not-allowed';

/** Dia (AAAA-MM-DD) em que o instante cai no fuso informado. */
function localDay(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

const firstDay = (event: EventPeriod) => localDay(new Date(event.startsAt), event.timezone);

/** O retiro vai do dia de início ao de término; os outros tipos cabem num dia (ADR-025). */
export function checkEventPeriod(event: EventPeriod): PeriodError | null {
  if (event.type !== 'retreat') return event.endDate === null ? null : 'end-date-not-allowed';
  if (event.endDate === null) return 'end-date-required';
  return event.endDate < firstDay(event) ? 'end-before-start' : null;
}

export function eventCoversDate(event: EventPeriod, date: string): boolean {
  const first = firstDay(event);
  return date >= first && date <= (event.endDate ?? first);
}

/** Eventos de um dia não têm horário de término: valem como em andamento por duas horas (BR18). */
const IN_PROGRESS_MS = 2 * 60 * 60 * 1000;

export type EventPhase = 'upcoming' | 'in-progress' | 'past';

export function eventPhase(
  event: EventPeriod & Pick<MinistryEvent, 'status'>,
  now: Date,
): EventPhase {
  const start = Date.parse(event.startsAt);
  if (now.getTime() < start) return 'upcoming';
  const running =
    event.endDate === null
      ? now.getTime() < start + IN_PROGRESS_MS
      : localDay(now, event.timezone) <= event.endDate;
  if (!running) return 'past';
  if (event.status === 'scheduled') return 'in-progress';
  // Cancelado não está acontecendo; o retiro cancelado segue à vista até o fim do período.
  return event.endDate === null ? 'past' : 'upcoming';
}
