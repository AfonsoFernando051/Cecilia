import type { NotificationPreferences } from '@missa/domain';
import type {
  Delivery,
  DeliveryLog,
  DeviceState,
  DeliveryResult,
  DeviceOfRecipient,
  NewPushSubscription,
  NotificationPreferencesRepository,
  PushAddress,
  PushChannels,
  PushPlatform,
  PushSubscriptionMetrics,
  PushSubscriptionRepository,
  ReminderCandidates,
  ReminderNotice,
  ReminderRound,
  SubscriptionResult,
} from './ports';

/** Portas falsas do módulo, para os testes dos casos de uso sem banco nem rede (ADR-018). */

/** O token do aparelho ou o endereço do navegador: o que identifica o aparelho no serviço. */
export const addressOf = (address: PushAddress) =>
  address.platform === 'web' ? address.endpoint : address.token;

const sameDevice = (one: PushAddress, other: PushAddress) =>
  one.platform === other.platform && addressOf(one) === addressOf(other);

/** Uma chave VAPID de mentira: o caso de uso só a repassa. */
export const WEB_PUSH_PUBLIC_KEY = 'chave-publica-vapid';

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
  readonly expired = new Set<string>();
  endedSessionsCleared = 0;

  register(subscription: NewPushSubscription) {
    const kept = this.subscriptions.filter(
      (other) => other.sessionId !== subscription.sessionId && !sameDevice(other, subscription),
    );
    this.subscriptions.splice(0, this.subscriptions.length, ...kept, subscription);
    return Promise.resolve();
  }

  async renew(subscription: NewPushSubscription) {
    if ((await this.deviceState(subscription.sessionId)) === null) return false;
    await this.register(subscription);
    return true;
  }

  deviceState(sessionId: string): Promise<DeviceState | null> {
    const device = this.subscriptions.find((other) => other.sessionId === sessionId);
    if (!device) return Promise.resolve(null);
    return Promise.resolve(this.expired.has(device.id) ? 'expired' : 'active');
  }

  removeOfSession(sessionId: string) {
    return this.keep(({ sessionId: other }) => other !== sessionId);
  }

  removeOfEndedSessions() {
    this.endedSessionsCleared += 1;
    return Promise.resolve();
  }

  markExpired(subscriptionId: string) {
    this.expired.add(subscriptionId);
    return Promise.resolve();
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

/** Grava o que seria enviado; o resultado por token ou endereço pode ser escolhido. */
export class RecordingChannels implements PushChannels {
  readonly sent: { device: DeviceOfRecipient; notice: ReminderNotice }[] = [];
  readonly results = new Map<string, DeliveryResult>();
  /** Os tokens ou endereços que o serviço de push não aceita. */
  readonly refused = new Set<string>();

  constructor(private readonly platforms: readonly PushPlatform[] = ['android']) {}

  enabled() {
    return this.platforms;
  }

  webPushPublicKey() {
    return this.platforms.includes('web') ? WEB_PUSH_PUBLIC_KEY : null;
  }

  accepts(address: PushAddress) {
    return !this.refused.has(addressOf(address));
  }

  send(device: DeviceOfRecipient, notice: ReminderNotice) {
    this.sent.push({ device, notice });
    return Promise.resolve(this.results.get(addressOf(device)) ?? 'sent');
  }
}

export class RecordingSubscriptionMetrics implements PushSubscriptionMetrics {
  readonly recorded: [PushPlatform, SubscriptionResult][] = [];

  subscription(platform: PushPlatform, result: SubscriptionResult) {
    this.recorded.push([platform, result]);
  }
}
