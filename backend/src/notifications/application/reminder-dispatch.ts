import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  dueReminder,
  SETLIST_LEAD_DAYS,
  type NotificationPreferences,
  type ReminderKind,
} from '@missa/domain';
import { mapWithLimit } from './map-with-limit';
import type {
  DeliveryLog,
  DeliveryResult,
  DeviceOfRecipient,
  PushChannels,
  PushPlatform,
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
/**
 * Avisos enviados ao mesmo tempo. Um serviço de push que não responde prende só alguns, e a
 * rodada continua a usar poucas conexões do banco (o pool tem 10).
 */
const REMINDERS_AT_ONCE = 5;

export interface ReminderDispatchDependencies {
  readonly candidates: ReminderCandidates;
  readonly subscriptions: PushSubscriptionRepository;
  readonly deliveries: DeliveryLog;
  readonly channels: PushChannels;
}

export interface DeliveryOutcome {
  /** O canal do envio: o FCM, o APNs ou o Web Push. */
  readonly platform: PushPlatform;
  readonly kind: ReminderKind;
  readonly result: DeliveryResult;
}

/** Só o canal, o tipo e o resultado de cada envio: nada da pessoa, do aparelho ou do evento (BR45). */
export interface DispatchReport {
  readonly outcomes: readonly DeliveryOutcome[];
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
  constructor(private readonly deps: ReminderDispatchDependencies) {}

  async run(): Promise<DispatchReport> {
    await this.deps.subscriptions.removeOfEndedSessions();
    const { now, recipients } = await this.deps.candidates.due(HORIZON_MS);
    const reminders = KINDS.flatMap((kind) => recipients.map((recipient) => ({ kind, recipient })));
    const outcomes = await mapWithLimit(reminders, REMINDERS_AT_ONCE, ({ kind, recipient }) =>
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
    const enabled = this.deps.channels.enabled();
    const devices = recipient.devices.filter(({ platform }) => enabled.includes(platform));
    if (devices.length === 0) return [];
    const { userId, eventId } = recipient;
    if (!(await this.deps.deliveries.claim({ userId, eventId, kind, dueAt }))) return [];
    const notice = noticeOf(kind, recipient, preferences);
    const outcomes: DeliveryOutcome[] = [];
    for (const device of devices) {
      outcomes.push({
        platform: device.platform,
        kind,
        result: await this.deliver(device, notice),
      });
    }
    return outcomes;
  }

  private async deliver(device: DeviceOfRecipient, notice: ReminderNotice) {
    const result = await this.deps.channels.send(device, notice);
    if (result === 'gone') await this.deps.subscriptions.markExpired(device.id);
    if (result === 'sent') await this.deps.subscriptions.markUsed(device.id);
    return result;
  }
}
