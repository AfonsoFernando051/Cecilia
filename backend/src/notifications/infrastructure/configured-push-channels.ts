import type {
  DeliveryResult,
  DeviceOfRecipient,
  NativePushPlatform,
  PushAddress,
  PushChannels,
  PushPlatform,
  ReminderNotice,
  WebPushAddress,
} from '../application/ports';

const PLATFORMS: readonly PushPlatform[] = ['android', 'ios', 'web'];

/** O serviço de push de uma plataforma do app: o FCM no Android; o APNs, quando houver a chave. */
export interface PlatformSender {
  send(token: string, notice: ReminderNotice): Promise<DeliveryResult>;
}

/** O Web Push: entrega no endereço da inscrição do navegador, cifrado com as chaves dela. */
export interface BrowserSender {
  /** A chave pública VAPID, que o navegador usa para se inscrever. */
  readonly publicKey: string;
  accepts(subscription: WebPushAddress): boolean;
  send(subscription: WebPushAddress, notice: ReminderNotice): Promise<DeliveryResult>;
}

export type PushSenders = Partial<Record<NativePushPlatform, PlatformSender>> & {
  readonly web?: BrowserSender;
};

/** Os serviços configurados na Fly; o canal sem configuração fica desligado (ADR-044). */
export class ConfiguredPushChannels implements PushChannels {
  constructor(private readonly senders: PushSenders) {}

  enabled(): readonly PushPlatform[] {
    return PLATFORMS.filter((platform) => this.senders[platform]);
  }

  webPushPublicKey(): string | null {
    return this.senders.web?.publicKey ?? null;
  }

  /** O token do app só o serviço dele julga; o endereço do navegador, o Web Push confere antes. */
  accepts(address: PushAddress): boolean {
    if (address.platform !== 'web') return true;
    return this.senders.web?.accepts(address) ?? false;
  }

  send(device: DeviceOfRecipient, notice: ReminderNotice): Promise<DeliveryResult> {
    if (device.platform === 'web') {
      const sender = this.senders.web;
      return sender ? sender.send(device, notice) : Promise.resolve('failed');
    }
    const sender = this.senders[device.platform];
    return sender ? sender.send(device.token, notice) : Promise.resolve('failed');
  }
}
