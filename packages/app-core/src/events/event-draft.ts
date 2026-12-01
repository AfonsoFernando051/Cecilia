const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Fusos oferecidos na criação de eventos; o primeiro é o padrão. */
export const EVENT_TIMEZONES = [
  { value: 'America/Sao_Paulo', label: 'Brasília (UTC−3)' },
  { value: 'America/Manaus', label: 'Manaus (UTC−4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (UTC−5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (UTC−2)' },
] as const;

export type EventTimezone = (typeof EVENT_TIMEZONES)[number]['value'];

export interface EventDraftFields {
  readonly title: string;
  /** Data ISO (AAAA-MM-DD) ou `null` quando o que foi digitado não é uma data. */
  readonly date: string | null;
  readonly time: string;
  readonly location: string;
}

export type EventDraftErrors = Partial<Record<keyof EventDraftFields, string>>;

export function validateEventDraft({ title, date, time, location }: EventDraftFields) {
  const errors: EventDraftErrors = {};
  if (!title.trim()) errors.title = 'Informe o título.';
  if (!date) errors.date = 'Informe a data.';
  if (!TIME.test(time)) errors.time = 'Informe o horário.';
  if (!location.trim()) errors.location = 'Informe o local.';
  return errors;
}
