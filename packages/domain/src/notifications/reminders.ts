/** Antecedência do lembrete de publicar o repertório, em dias (BR44). */
export const SETLIST_LEAD_DAYS = [1, 2, 3, 5, 7] as const;
export type SetlistLeadDays = (typeof SETLIST_LEAD_DAYS)[number];

/** De quanto em quanto tempo o lembrete do repertório se repete, em horas; `null` é uma vez. */
export const SETLIST_REPEAT_HOURS = [null, 12, 24, 48] as const;
export type SetlistRepeatHours = (typeof SETLIST_REPEAT_HOURS)[number];

/** Antecedência do aviso de início, em minutos: de 15 minutos a 1 dia (BR44). */
export const START_LEAD_MINUTES = [15, 30, 60, 120, 180, 1440] as const;
export type StartLeadMinutes = (typeof START_LEAD_MINUTES)[number];

export type ReminderKind = 'setlist' | 'start';

/** Escolhas da pessoa, para a conta inteira (BR44). */
export interface NotificationPreferences {
  readonly setlist: {
    readonly enabled: boolean;
    readonly leadDays: SetlistLeadDays;
    readonly repeatHours: SetlistRepeatHours;
  };
  readonly start: { readonly enabled: boolean; readonly leadMinutes: StartLeadMinutes };
  /** Os avisos da escala de músicos (BR60): quando saem é fixo. */
  readonly roster: { readonly enabled: boolean };
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  setlist: { enabled: true, leadDays: 3, repeatHours: 24 },
  start: { enabled: true, leadMinutes: 60 },
  roster: { enabled: true },
};

/** O que a conta do aviso precisa saber do evento. */
export interface ReminderEvent {
  readonly startsAt: Date;
  readonly createdAt: Date;
  /** Há revisão publicada; nas várias datas (BR39), a de qualquer uma vale para todas. */
  readonly setlistPublished: boolean;
}

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * Os instantes previstos do aviso, em ordem. A antecedência conta em horas exatas: na troca de
 * horário de verão, "1 dia antes" fica uma hora fora do relógio local.
 */
export function reminderSlots(
  kind: ReminderKind,
  startsAt: Date,
  preferences: NotificationPreferences,
): Date[] {
  const start = startsAt.getTime();
  if (kind === 'start') return [new Date(start - preferences.start.leadMinutes * MINUTE_MS)];
  const { leadDays, repeatHours } = preferences.setlist;
  const first = start - leadDays * DAY_MS;
  if (repeatHours === null) return [new Date(first)];
  const slots: Date[] = [];
  for (let instant = first; instant < start; instant += repeatHours * HOUR_MS) {
    slots.push(new Date(instant));
  }
  return slots;
}

/**
 * O aviso devido agora: o último instante previsto que já passou, para um atraso do servidor
 * gerar um aviso só. Nunca no início ou depois dele, nem num instante anterior à criação do evento,
 * nem no lembrete do repertório já publicado (BR44).
 */
export function dueReminder(
  kind: ReminderKind,
  event: ReminderEvent,
  preferences: NotificationPreferences,
  now: Date,
): Date | null {
  if (!preferences[kind].enabled) return null;
  if (kind === 'setlist' && event.setlistPublished) return null;
  if (now >= event.startsAt) return null;
  const passed = reminderSlots(kind, event.startsAt, preferences).filter(
    (slot) => slot >= event.createdAt && slot <= now,
  );
  return passed.at(-1) ?? null;
}
