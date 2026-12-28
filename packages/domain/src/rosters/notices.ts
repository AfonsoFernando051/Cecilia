import type { RosterAnswer } from './roster';

/**
 * Os avisos da escala: para quem entrou, para quem precisa responder de novo porque a data mudou,
 * para quem não respondeu e para quem a montou (BR60).
 */
export type RosterNoticeKind =
  'roster-assigned' | 'roster-rescheduled' | 'roster-reminder' | 'roster-declined';

export interface RosterNoticeSubject {
  readonly userId: string;
  /** `null` quando a conta de quem montou não existe mais. */
  readonly assignedBy: string | null;
  readonly assignedAt: Date;
  readonly answer: RosterAnswer;
  readonly answeredAt: Date | null;
  /** Quando a data mudou e a resposta foi pedida de novo; `null` se nunca. */
  readonly rescheduledAt: Date | null;
  /** A mudança pode pegar várias datas: só a primeira de cada pessoa leva o aviso. */
  readonly announcesReschedule: boolean;
  readonly startsAt: Date;
}

export interface DueRosterNotice {
  readonly kind: RosterNoticeKind;
  /** Quem recebe. */
  readonly userId: string;
  readonly dueAt: Date;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Se o servidor ficou fora do ar, um aviso do que aconteceu ainda sai até este atraso. */
export const ROSTER_NOTICE_DELAY_MS = DAY_MS;
const REMINDERS_BEFORE_MS = [3 * DAY_MS, DAY_MS];
/** Quem acabou de ser escalado, ou de ver a data mudar, já foi avisado: o lembrete espera isto. */
const QUIET_AFTER_NOTICE_MS = 12 * HOUR_MS;

const isRecent = (instant: Date, now: Date) =>
  instant <= now && now.getTime() - instant.getTime() <= ROSTER_NOTICE_DELAY_MS;

function dueReminderOf(
  { assignedAt, rescheduledAt, startsAt }: RosterNoticeSubject,
  now: Date,
): Date | undefined {
  const asked = Math.max(assignedAt.getTime(), rescheduledAt?.getTime() ?? 0);
  return REMINDERS_BEFORE_MS.map((ms) => new Date(startsAt.getTime() - ms))
    .filter((slot) => slot.getTime() - asked >= QUIET_AFTER_NOTICE_MS && slot <= now)
    .at(-1);
}

/** O que avisar agora sobre uma pessoa da escala; nada depois que o evento começa. */
export function dueRosterNotices(entry: RosterNoticeSubject, now: Date): DueRosterNotice[] {
  const { userId, assignedBy, assignedAt, rescheduledAt, answer, answeredAt, startsAt } = entry;
  if (now >= startsAt) return [];
  if (answer === 'not_going') {
    if (!answeredAt || !assignedBy || assignedBy === userId || !isRecent(answeredAt, now))
      return [];
    return [{ kind: 'roster-declined', userId: assignedBy, dueAt: answeredAt }];
  }
  if (answer === 'going') return [];
  const reminder = dueReminderOf(entry, now);
  if (reminder) return [{ kind: 'roster-reminder', userId, dueAt: reminder }];
  // Quem já soube da mudança não precisa saber que foi escalado antes dela.
  if (rescheduledAt)
    return entry.announcesReschedule && isRecent(rescheduledAt, now)
      ? [{ kind: 'roster-rescheduled', userId, dueAt: rescheduledAt }]
      : [];
  if (assignedBy === userId || !isRecent(assignedAt, now)) return [];
  return [{ kind: 'roster-assigned', userId, dueAt: assignedAt }];
}
