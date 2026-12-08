import type { Messages } from '@missa/i18n';
import { checkEventPeriod, type EventType, type MinistryEvent } from '@missa/domain';
import { localDateOf, localTimeOf } from './event-time';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TIME = '10:00';

/** Fusos oferecidos na criação de eventos; o primeiro é o padrão. */
export const EVENT_TIMEZONES = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Rio_Branco',
  'America/Noronha',
] as const;

export type EventTimezone = (typeof EVENT_TIMEZONES)[number];

export interface EventDraftFields {
  readonly type: EventType;
  readonly title: string;
  /** Data ISO (AAAA-MM-DD) ou `null` quando o que foi digitado não é uma data. */
  readonly date: string | null;
  /** Só o retiro usa; vazio enquanto não houver data válida. */
  readonly endDate: string;
  /** Só o retiro usa; vazio enquanto não for escolhido. */
  readonly endTime: string;
  readonly time: string;
  readonly location: string;
}

export type EventDraftErrors = Partial<Record<keyof EventDraftFields, string>>;

export function validateEventDraft(draft: EventDraftFields, t: Messages) {
  const { type, title, date, time, location } = draft;
  const errors: EventDraftErrors = {};
  if (!title.trim()) errors.title = t.events.missingTitle;
  if (!date) errors.date = t.events.missingDate;
  if (!TIME.test(time)) errors.time = t.events.missingTime;
  if (!location.trim()) errors.location = t.events.missingLocation;
  return type === 'retreat' ? { ...errors, ...retreatEndErrors(draft, t) } : errors;
}

/** O formulário já trabalha no horário local do evento: lê-lo como UTC não muda o dia. */
function periodProblem(date: string, time: string, endDate: string, endTime: string | null) {
  const startsAt = `${date}T${TIME.test(time) ? time : '00:00'}:00Z`;
  return checkEventPeriod({ type: 'retreat', startsAt, timezone: 'UTC', endDate, endTime });
}

function retreatEndErrors(
  { date, time, endDate, endTime }: EventDraftFields,
  t: Messages,
): EventDraftErrors {
  const errors: EventDraftErrors = {};
  if (!isIsoDate(endDate)) errors.endDate = t.events.missingEndDate;
  else if (date && periodProblem(date, time, endDate, null)) {
    errors.endDate = t.events.endDateBeforeStart;
  }
  if (!TIME.test(endTime)) errors.endTime = t.events.missingEndTime;
  else if (!errors.endDate && date && TIME.test(time)) {
    if (periodProblem(date, time, endDate, endTime)) {
      errors.endTime = t.events.endBeforeStart;
    }
  }
  return errors;
}

/** O que a pessoa preenche ao criar ou editar um evento. */
export interface EventFormValues {
  readonly type: EventType;
  readonly title: string;
  /** AAAA-MM-DD; vazio enquanto não houver data válida. */
  readonly date: string;
  /** Último dia do retiro (AAAA-MM-DD); vazio nos outros tipos. */
  readonly endDate: string;
  /** Horário de término do retiro (HH:MM); vazio nos outros tipos. */
  readonly endTime: string;
  readonly time: string;
  readonly location: string;
  readonly timezone: string;
}

export const isIsoDate = (text: string): boolean => ISO_DATE.test(text);

export function newEventValues(date = ''): EventFormValues {
  return {
    type: 'mass',
    title: '',
    date: isIsoDate(date) ? date : '',
    endDate: '',
    endTime: '',
    time: DEFAULT_TIME,
    location: '',
    timezone: EVENT_TIMEZONES[0],
  };
}

export function eventFormValuesOf(event: MinistryEvent): EventFormValues {
  return {
    type: event.type,
    title: event.title,
    date: localDateOf(event.startsAt, event.timezone),
    endDate: event.endDate ?? '',
    endTime: event.endTime ?? '',
    time: localTimeOf(event.startsAt, event.timezone),
    location: event.location,
    timezone: event.timezone,
  };
}

/** Inclui o fuso atual do evento, mesmo fora da lista, para a edição não o trocar. */
export function eventTimezoneOptions(
  current: string,
  t: Messages,
): ReadonlyArray<{ readonly value: string; readonly label: string }> {
  const offered = EVENT_TIMEZONES.map((value) => ({ value, label: t.events.timezones[value] }));
  return offered.some((zone) => zone.value === current)
    ? offered
    : [...offered, { value: current, label: current }];
}
