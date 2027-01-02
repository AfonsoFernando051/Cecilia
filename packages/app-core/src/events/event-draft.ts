import type { Messages } from '@missa/i18n';
import {
  checkEventPeriod,
  isRecurringEventType,
  type EventType,
  type MinistryEvent,
  type MomentsType,
} from '@missa/domain';
import { localDateOf, localTimeOf } from './event-time';
import { isIsoDate } from './numeric-date';
import { NO_REPEAT, validateRepeat, type RepeatErrors, type RepeatValues } from './repeat-choice';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DEFAULT_TIME = '10:00';

/** Fusos oferecidos na criação de eventos; o primeiro é o padrão. */
export const EVENT_TIMEZONES = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Rio_Branco',
  'America/Noronha',
] as const;

export type EventTimezone = (typeof EVENT_TIMEZONES)[number];

/** Quando é uma data do evento, como a pessoa preenche. */
export interface EventDateValues {
  /** AAAA-MM-DD; vazio enquanto não houver data válida. */
  readonly date: string;
  readonly time: string;
  /** Último dia do retiro (AAAA-MM-DD); vazio nos outros tipos. */
  readonly endDate: string;
  /** Horário de término do retiro (HH:MM); vazio nos outros tipos. */
  readonly endTime: string;
}

/** O que a pessoa preenche ao criar ou editar um evento. */
export interface EventFormValues extends EventDateValues {
  readonly type: EventType;
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  /** As datas do evento novo além da primeira, na ordem do formulário (BR39). */
  readonly otherDates: readonly EventDateValues[];
  /** Se o evento novo se repete (BR42); a edição de uma data não muda a repetição. */
  readonly repeat: RepeatValues;
}

export type EventDateErrors = Partial<Record<keyof EventDateValues, string>>;

export interface EventDraftErrors extends EventDateErrors {
  title?: string;
  location?: string;
  /**
   * Os erros de cada data que os tem, ausente sem nenhum. Pela própria data, e não pela posição:
   * o erro some quando ela muda e não passa para outra quando ela sai do formulário.
   */
  otherDates?: ReadonlyMap<EventDateValues, EventDateErrors>;
  repeat?: RepeatErrors;
}

/** O formulário cria uma repetição: escolheu repetir, num tipo que se repete (BR42). */
export const repeats = ({ type, repeat }: Pick<EventFormValues, 'type' | 'repeat'>): boolean =>
  repeat.choice !== 'none' && isRecurringEventType(type);

export function validateEventDraft(
  draft: Omit<EventFormValues, 'timezone'>,
  t: Messages,
): EventDraftErrors {
  const errors: EventDraftErrors = validateEventDate(draft.type, draft, t);
  if (!draft.title.trim()) errors.title = t.events.missingTitle;
  if (!draft.location.trim()) errors.location = t.events.missingLocation;
  if (repeats(draft)) {
    const repeat = validateRepeat(draft.repeat, draft.date, t);
    // O evento que se repete não tem outras datas: cada data é uma ocorrência (BR42).
    return Object.keys(repeat).length > 0 ? { ...errors, repeat } : errors;
  }
  const otherDates = new Map<EventDateValues, EventDateErrors>();
  draft.otherDates.forEach((date, index) => {
    const found = isRepeated(date, [draft, ...draft.otherDates.slice(0, index)])
      ? { date: t.events.dates.refusals['duplicate-event-date'] ?? '' }
      : validateEventDate(draft.type, date, t);
    if (Object.keys(found).length > 0) otherDates.set(date, found);
  });
  return otherDates.size > 0 ? { ...errors, otherDates } : errors;
}

/** O que falta ou não fecha numa data do evento. */
export function validateEventDate(
  type: EventType,
  values: EventDateValues,
  t: Messages,
): EventDateErrors {
  const errors: EventDateErrors = {};
  if (!isIsoDate(values.date)) errors.date = t.events.missingDate;
  if (!TIME.test(values.time)) errors.time = t.events.missingTime;
  return type === 'retreat' ? { ...errors, ...retreatEndErrors(values, t) } : errors;
}

/** Todas as datas do formulário estão no mesmo fuso: basta comparar dia e horário. */
const isRepeated = ({ date, time }: EventDateValues, earlier: readonly EventDateValues[]) =>
  isIsoDate(date) && earlier.some((other) => other.date === date && other.time === time);

/** O formulário já trabalha no horário local do evento: lê-lo como UTC não muda o dia. */
function periodProblem(date: string, time: string, endDate: string, endTime: string | null) {
  const startsAt = `${date}T${TIME.test(time) ? time : '00:00'}:00Z`;
  return checkEventPeriod({ type: 'retreat', startsAt, timezone: 'UTC', endDate, endTime });
}

function retreatEndErrors(
  { date, time, endDate, endTime }: EventDateValues,
  t: Messages,
): EventDateErrors {
  const errors: EventDateErrors = {};
  const hasDate = isIsoDate(date);
  if (!isIsoDate(endDate)) errors.endDate = t.events.missingEndDate;
  else if (hasDate && periodProblem(date, time, endDate, null)) {
    errors.endDate = t.events.endDateBeforeStart;
  }
  if (!TIME.test(endTime)) errors.endTime = t.events.missingEndTime;
  else if (!errors.endDate && hasDate && TIME.test(time)) {
    if (periodProblem(date, time, endDate, endTime)) {
      errors.endTime = t.events.endBeforeStart;
    }
  }
  return errors;
}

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
    otherDates: [],
    repeat: NO_REPEAT,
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
    // As outras datas do evento são editadas cada uma na sua tela.
    otherDates: [],
    repeat: NO_REPEAT,
  };
}

/**
 * O formulário da cópia de um evento (BR61): tudo do original, menos os dias, que a pessoa escolhe.
 * As outras datas e a repetição ficam no original.
 */
export const duplicateEventValues = (event: MinistryEvent): EventFormValues => ({
  ...eventFormValuesOf(event),
  date: '',
  endDate: '',
});

/** O formulário do ensaio que se transforma: os dados dele, no tipo de destino (BR77). */
export const conversionValues = (event: MinistryEvent, type: MomentsType): EventFormValues => ({
  ...eventFormValuesOf(event),
  type,
});

/** O formulário do evento criado a partir de um ensaio, que não muda (BR77). */
export const preparedEventValues = (event: MinistryEvent, type: MomentsType): EventFormValues => ({
  ...duplicateEventValues(event),
  type,
});

/** Outra data, com os horários de uma que já existe, que costumam se repetir. */
export const nextDateValues = ({ time, endTime }: EventDateValues): EventDateValues => ({
  date: '',
  time,
  endDate: '',
  endTime,
});

export function withAnotherDate(values: EventFormValues): EventFormValues {
  const previous = values.otherDates.at(-1) ?? values;
  return { ...values, otherDates: [...values.otherDates, nextDateValues(previous)] };
}

export const withoutDate = (values: EventFormValues, index: number): EventFormValues => ({
  ...values,
  otherDates: values.otherDates.filter((_, position) => position !== index),
});

/** Muda um campo de uma das outras datas, pela posição dela. */
export const changeEventDate = (
  values: EventFormValues,
  index: number,
  field: keyof EventDateValues,
  value: string,
): EventFormValues => ({
  ...values,
  otherDates: values.otherDates.map((date, position) =>
    position === index ? { ...date, [field]: value } : date,
  ),
});

/** Os dias já preenchidos, uma vez cada e em ordem: a missa mostra o dia litúrgico de cada um. */
export const chosenDays = ({ date, otherDates }: EventFormValues): string[] =>
  [...new Set([date, ...otherDates.map((other) => other.date)].filter(isIsoDate))].sort();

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
