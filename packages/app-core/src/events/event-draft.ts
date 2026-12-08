import { checkEventPeriod, type EventType, type MinistryEvent } from '@missa/domain';
import { localDateOf, localTimeOf } from './event-time';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TIME = '10:00';

/** Fusos oferecidos na criação de eventos; o primeiro é o padrão. */
export const EVENT_TIMEZONES = [
  { value: 'America/Sao_Paulo', label: 'Brasília (UTC−3)' },
  { value: 'America/Manaus', label: 'Manaus (UTC−4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (UTC−5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (UTC−2)' },
] as const;

export type EventTimezone = (typeof EVENT_TIMEZONES)[number]['value'];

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

export function validateEventDraft(draft: EventDraftFields) {
  const { type, title, date, time, location } = draft;
  const errors: EventDraftErrors = {};
  if (!title.trim()) errors.title = 'Informe o título.';
  if (!date) errors.date = 'Informe a data.';
  if (!TIME.test(time)) errors.time = 'Informe o horário.';
  if (!location.trim()) errors.location = 'Informe o local.';
  return type === 'retreat' ? { ...errors, ...retreatEndErrors(draft) } : errors;
}

/** O formulário já trabalha no horário local do evento: lê-lo como UTC não muda o dia. */
function periodProblem(date: string, time: string, endDate: string, endTime: string | null) {
  const startsAt = `${date}T${TIME.test(time) ? time : '00:00'}:00Z`;
  return checkEventPeriod({ type: 'retreat', startsAt, timezone: 'UTC', endDate, endTime });
}

function retreatEndErrors({ date, time, endDate, endTime }: EventDraftFields): EventDraftErrors {
  const errors: EventDraftErrors = {};
  if (!isIsoDate(endDate)) errors.endDate = 'Informe a data de término.';
  else if (date && periodProblem(date, time, endDate, null)) {
    errors.endDate = 'O término não pode ser antes do início.';
  }
  if (!TIME.test(endTime)) errors.endTime = 'Informe o horário de término.';
  else if (!errors.endDate && date && TIME.test(time)) {
    if (periodProblem(date, time, endDate, endTime)) {
      errors.endTime = 'O término deve ser depois do início.';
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
    timezone: EVENT_TIMEZONES[0].value,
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
): ReadonlyArray<{ readonly value: string; readonly label: string }> {
  return EVENT_TIMEZONES.some((zone) => zone.value === current)
    ? EVENT_TIMEZONES
    : [...EVENT_TIMEZONES, { value: current, label: current }];
}
