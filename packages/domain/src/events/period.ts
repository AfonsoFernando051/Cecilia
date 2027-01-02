import type { MinistryEvent } from './types';

type EventPeriod = Pick<MinistryEvent, 'type' | 'startsAt' | 'timezone' | 'endDate' | 'endTime'>;

type PeriodError =
  'end-date-required' | 'end-before-start' | 'end-date-not-allowed' | 'end-time-not-allowed';

/** Data e hora (AAAA-MM-DD HH:MM) do instante no fuso informado; ordenam como texto. */
function localMinute(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`;
}

const localDay = (instant: Date, timezone: string) => localMinute(instant, timezone).slice(0, 10);

const firstDay = (event: EventPeriod) => localDay(new Date(event.startsAt), event.timezone);

/** O retiro vai do início ao término; os outros tipos cabem num dia (ADR-025). */
export function checkEventPeriod(event: EventPeriod): PeriodError | null {
  if (event.type !== 'retreat') {
    if (event.endDate !== null) return 'end-date-not-allowed';
    return event.endTime === null ? null : 'end-time-not-allowed';
  }
  if (event.endDate === null) return 'end-date-required';
  if (event.endDate < firstDay(event)) return 'end-before-start';
  const start = localMinute(new Date(event.startsAt), event.timezone);
  return event.endTime && `${event.endDate} ${event.endTime}` <= start ? 'end-before-start' : null;
}

export function eventCoversDate(event: EventPeriod, date: string): boolean {
  const first = firstDay(event);
  return date >= first && date <= (event.endDate ?? first);
}

export type EventPhase = 'upcoming' | 'in-progress' | 'past';

/** Sem horário de término, o retiro vale até o fim do último dia (BR18). */
function isBeforeEnd(now: Date, endDate: string, { endTime, timezone }: EventPeriod): boolean {
  // Cópias guardadas no aparelho antes do campo não o têm.
  return endTime
    ? localMinute(now, timezone) < `${endDate} ${endTime}`
    : localDay(now, timezone) <= endDate;
}

type FinishError = 'event-not-started' | 'event-finish-not-allowed';

/**
 * Só o evento de um dia, agendado e já iniciado se finaliza; o retiro tem término próprio.
 * Finalizar de novo não é erro: quem chama devolve o evento como está.
 */
export function checkEventFinish(
  event: EventPeriod & Pick<MinistryEvent, 'status'>,
  now: Date,
): FinishError | null {
  if (event.endDate !== null || event.status !== 'scheduled') return 'event-finish-not-allowed';
  return now.getTime() < Date.parse(event.startsAt) ? 'event-not-started' : null;
}

/** Um término anterior ao início vem de um evento remarcado depois: não vale mais. */
export function isEventFinished(event: Pick<MinistryEvent, 'startsAt' | 'finishedAt'>): boolean {
  return !!event.finishedAt && Date.parse(event.finishedAt) >= Date.parse(event.startsAt);
}

/** O que começa tarde, como a missa da noite de Natal, não acaba à meia-noite. */
const MIN_RUNNING_MS = 4 * 60 * 60 * 1000;

/**
 * O evento de um dia que ninguém finalizou sai sozinho na virada do dia, no fuso dele, e nunca
 * antes de quatro horas de duração (BR18).
 */
function isDayOver({ startsAt, timezone }: EventPeriod, now: Date): boolean {
  const start = new Date(startsAt);
  return (
    localDay(now, timezone) > localDay(start, timezone) &&
    now.getTime() >= start.getTime() + MIN_RUNNING_MS
  );
}

export function eventPhase(
  event: EventPeriod & Pick<MinistryEvent, 'status' | 'finishedAt'>,
  now: Date,
): EventPhase {
  const start = Date.parse(event.startsAt);
  if (now.getTime() < start) return 'upcoming';
  const running =
    event.endDate === null
      ? !isEventFinished(event) && !isDayOver(event, now)
      : isBeforeEnd(now, event.endDate, event);
  if (!running) return 'past';
  if (event.status === 'scheduled') return 'in-progress';
  // Cancelado não está acontecendo; o retiro cancelado segue à vista até o fim do período.
  return event.endDate === null ? 'past' : 'upcoming';
}
