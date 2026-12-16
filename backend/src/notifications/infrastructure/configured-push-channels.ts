import type {
  DeliveryResult,
  DeviceOfRecipient,
  PushChannels,
  PushPlatform,
  ReminderNotice,
} from '../application/ports';

const PLATFORMS: readonly PushPlatform[] = ['android', 'ios'];

/** O serviço de push de uma plataforma: o FCM no Android; o APNs, quando houver a chave. */
export interface PlatformSender {
  send(token: string, notice: ReminderNotice): Promise<DeliveryResult>;
}

/** Os serviços configurados na Fly; o canal sem configuração fica desligado (ADR-044). */
export class ConfiguredPushChannels implements PushChannels {
  constructor(private readonly senders: Partial<Record<PushPlatform, PlatformSender>>) {}

  enabled(): readonly PushPlatform[] {
    return PLATFORMS.filter((platform) => this.senders[platform]);
  }

  send(device: DeviceOfRecipient, notice: ReminderNotice): Promise<DeliveryResult> {
    const sender = this.senders[device.platform];
    return sender ? sender.send(device.token, notice) : Promise.resolve('failed');
  }
}
