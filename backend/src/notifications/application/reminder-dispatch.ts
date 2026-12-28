import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  dueReminder,
  SETLIST_LEAD_DAYS,
  type NotificationPreferences,
  type ReminderKind,
} from '@missa/domain';
import { mapWithLimit } from './map-with-limit';
import {
  NoticeDelivery,
  NOTICES_AT_ONCE,
  type DeliveryOutcome,
  type DispatchReport,
} from './notice-delivery';
import type {
  DeliveryLog,
  PushChannels,
  PushSubscriptionRepository,
  ReminderCandidates,
  ReminderNotice,
  ReminderRecipient,
} from './ports';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A maior antecedência e mais um dia de folga. */
const HORIZON_MS = (Math.max(...SETLIST_LEAD_DAYS) + 1) * DAY_MS;
/** O aviso de início vem antes: é o que perde o sentido se atrasar. */
const KINDS: readonly ReminderKind[] = ['start', 'setlist'];
export interface ReminderDispatchDependencies {
  readonly candidates: ReminderCandidates;
  readonly subscriptions: PushSubscriptionRepository;
  readonly deliveries: DeliveryLog;
  readonly channels: PushChannels;
}

function noticeOf(
  kind: ReminderKind,
  recipient: ReminderRecipient,
  preferences: NotificationPreferences,
): ReminderNotice {
  const { eventId: id, title, startsAt, timezone } = recipient;
  const event = { id, title, startsAt, timezone };
  return kind === 'setlist'
    ? { kind, event }
    : { kind, event, leadMinutes: preferences.start.leadMinutes };
}

/**
 * Uma rodada dos avisos (ADR-044): decide na hora o que cada membro deve receber, com o
 * repertório, o evento e as preferências como estão agora, e grava o envio antes de fazê-lo, para
 * duas rodadas ou duas máquinas não mandarem o mesmo aviso duas vezes.
 */
export class ReminderDispatch {
  private readonly delivery: NoticeDelivery;

  constructor(private readonly deps: ReminderDispatchDependencies) {
    this.delivery = new NoticeDelivery(deps);
  }

  async run(): Promise<DispatchReport> {
    await this.deps.subscriptions.removeOfEndedSessions();
    const { now, recipients } = await this.deps.candidates.due(HORIZON_MS);
    const reminders = KINDS.flatMap((kind) => recipients.map((recipient) => ({ kind, recipient })));
    const outcomes = await mapWithLimit(reminders, NOTICES_AT_ONCE, ({ kind, recipient }) =>
      this.remind(recipient, kind, now),
    );
    return { outcomes: outcomes.flat() };
  }

  private async remind(
    recipient: ReminderRecipient,
    kind: ReminderKind,
    now: Date,
  ): Promise<DeliveryOutcome[]> {
    const preferences = recipient.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES;
    const dueAt = dueReminder(kind, recipient, preferences, now);
    if (!dueAt) return [];
    const received = recipient.delivered.some(
      (delivery) => delivery.kind === kind && delivery.dueAt.getTime() === dueAt.getTime(),
    );
    if (received) return [];
    const { userId, eventId } = recipient;
    return this.delivery.deliver(
      { userId, eventId, kind, dueAt },
      recipient.devices,
      noticeOf(kind, recipient, preferences),
    );
  }
}
