import type { NotificationPreferences } from '@missa/domain';
import type {
  Delivery,
  DeliveryLog,
  DeliveryResult,
  DeviceOfRecipient,
  NewPushSubscription,
  NotificationPreferencesRepository,
  PushChannels,
  PushPlatform,
  PushSubscriptionRepository,
  ReminderCandidates,
  ReminderNotice,
  ReminderRound,
} from './ports';

/** Portas falsas do módulo, para os testes dos casos de uso sem banco nem rede (ADR-018). */

export class InMemoryPreferences implements NotificationPreferencesRepository {
  readonly saved = new Map<string, NotificationPreferences>();

  find(userId: string) {
    return Promise.resolve(this.saved.get(userId) ?? null);
  }

  save(userId: string, preferences: NotificationPreferences) {
    this.saved.set(userId, preferences);
    return Promise.resolve();
  }
}

export class InMemorySubscriptions implements PushSubscriptionRepository {
  readonly subscriptions: NewPushSubscription[] = [];
  readonly used: string[] = [];
  endedSessionsCleared = 0;

  register(subscription: NewPushSubscription) {
    const kept = this.subscriptions.filter(
      ({ sessionId, platform, token }) =>
        sessionId !== subscription.sessionId &&
        !(platform === subscription.platform && token === subscription.token),
    );
    this.subscriptions.splice(0, this.subscriptions.length, ...kept, subscription);
    return Promise.resolve();
  }

  hasDevice(sessionId: string) {
    return Promise.resolve(this.subscriptions.some((other) => other.sessionId === sessionId));
  }

  removeOfSession(sessionId: string) {
    return this.keep(({ sessionId: other }) => other !== sessionId);
  }

  removeOfEndedSessions() {
    this.endedSessionsCleared += 1;
    return Promise.resolve();
  }

  remove(subscriptionId: string) {
    return this.keep(({ id }) => id !== subscriptionId);
  }

  markUsed(subscriptionId: string) {
    this.used.push(subscriptionId);
    return Promise.resolve();
  }

  private keep(predicate: (subscription: NewPushSubscription) => boolean) {
    const kept = this.subscriptions.filter(predicate);
    this.subscriptions.splice(0, this.subscriptions.length, ...kept);
    return Promise.resolve();
  }
}

export class FixedCandidates implements ReminderCandidates {
  horizonMs: number | null = null;

  constructor(public round: ReminderRound) {}

  due(horizonMs: number) {
    this.horizonMs = horizonMs;
    return Promise.resolve(this.round);
  }
}

export class InMemoryDeliveryLog implements DeliveryLog {
  readonly claimed: Delivery[] = [];

  claim(delivery: Delivery) {
    const taken = this.claimed.some(
      (other) =>
        other.userId === delivery.userId &&
        other.eventId === delivery.eventId &&
        other.kind === delivery.kind &&
        other.dueAt.getTime() === delivery.dueAt.getTime(),
    );
    if (!taken) this.claimed.push(delivery);
    return Promise.resolve(!taken);
  }
}

/** Grava o que seria enviado; o resultado por token pode ser escolhido. */
export class RecordingChannels implements PushChannels {
  readonly sent: { device: DeviceOfRecipient; notice: ReminderNotice }[] = [];
  readonly results = new Map<string, DeliveryResult>();

  constructor(private readonly platforms: readonly PushPlatform[] = ['android']) {}

  enabled() {
    return this.platforms;
  }

  send(device: DeviceOfRecipient, notice: ReminderNotice) {
    this.sent.push({ device, notice });
    return Promise.resolve(this.results.get(device.token) ?? 'sent');
  }
}
