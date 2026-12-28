import type { RosterAnswer } from './roster';

/** Os avisos da escala: para quem entrou, para quem não respondeu e para quem a montou (BR60). */
export type RosterNoticeKind = 'roster-assigned' | 'roster-reminder' | 'roster-declined';

export interface RosterNoticeSubject {
  readonly userId: string;
  /** `null` quando a conta de quem montou não existe mais. */
  readonly assignedBy: string | null;
  readonly assignedAt: Date;
  readonly answer: RosterAnswer;
  readonly answeredAt: Date | null;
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
/** Quem acabou de ser escalado já foi avisado: o lembrete espera ao menos isto. */
const QUIET_AFTER_ASSIGNMENT_MS = 12 * HOUR_MS;

const isRecent = (instant: Date, now: Date) =>
  instant <= now && now.getTime() - instant.getTime() <= ROSTER_NOTICE_DELAY_MS;

function dueReminderOf({ assignedAt, startsAt }: RosterNoticeSubject, now: Date): Date | undefined {
  return REMINDERS_BEFORE_MS.map((ms) => new Date(startsAt.getTime() - ms))
    .filter(
      (slot) => slot.getTime() - assignedAt.getTime() >= QUIET_AFTER_ASSIGNMENT_MS && slot <= now,
    )
    .at(-1);
}

/** O que avisar agora sobre uma pessoa da escala; nada depois que o evento começa. */
export function dueRosterNotices(entry: RosterNoticeSubject, now: Date): DueRosterNotice[] {
  const { userId, assignedBy, assignedAt, answer, answeredAt, startsAt } = entry;
  if (now >= startsAt) return [];
  if (answer === 'not_going') {
    if (!answeredAt || !assignedBy || assignedBy === userId || !isRecent(answeredAt, now))
      return [];
    return [{ kind: 'roster-declined', userId: assignedBy, dueAt: answeredAt }];
  }
  if (answer === 'going') return [];
  const reminder = dueReminderOf(entry, now);
  if (reminder) return [{ kind: 'roster-reminder', userId, dueAt: reminder }];
  if (assignedBy === userId || !isRecent(assignedAt, now)) return [];
  return [{ kind: 'roster-assigned', userId, dueAt: assignedAt }];
}
