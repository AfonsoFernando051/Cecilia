import type {
  Delivery,
  DeliveryLog,
  DeliveryResult,
  DeviceOfRecipient,
  NoticeKind,
  PushChannels,
  PushNotice,
  PushPlatform,
  PushSubscriptionRepository,
  ReminderNotice,
} from './ports';

/**
 * Avisos enviados ao mesmo tempo. Um serviço de push que não responde prende só alguns, e a
 * rodada continua a usar poucas conexões do banco (o pool tem 10).
 */
export const NOTICES_AT_ONCE = 5;

export interface DeliveryOutcome {
  /** O canal do envio: o FCM, o APNs ou o Web Push. */
  readonly platform: PushPlatform;
  readonly kind: NoticeKind;
  readonly result: DeliveryResult;
}

/** Só o canal, o tipo e o resultado de cada envio: nada da pessoa, do aparelho ou do evento (BR45). */
export interface DispatchReport {
  readonly outcomes: readonly DeliveryOutcome[];
}

export interface NoticeDeliveryDependencies {
  readonly subscriptions: PushSubscriptionRepository;
  readonly deliveries: DeliveryLog;
  readonly channels: PushChannels;
}

type DeviceDeliveryDependencies = Omit<NoticeDeliveryDependencies, 'deliveries'>;

/** Leva um aviso a cada aparelho de uma pessoa, um por vez, e guarda o que o serviço respondeu. */
export class DeviceDelivery {
  constructor(private readonly deps: DeviceDeliveryDependencies) {}

  /** Os aparelhos das plataformas com serviço de push configurado. */
  reachable(devices: readonly DeviceOfRecipient[]): readonly DeviceOfRecipient[] {
    const enabled = this.deps.channels.enabled();
    return devices.filter(({ platform }) => enabled.includes(platform));
  }

  async send(
    devices: readonly DeviceOfRecipient[],
    notice: PushNotice,
  ): Promise<DeliveryOutcome[]> {
    const outcomes: DeliveryOutcome[] = [];
    for (const device of devices) {
      const result = await this.deps.channels.send(device, notice);
      if (result === 'gone') await this.deps.subscriptions.markExpired(device.id);
      if (result === 'sent') await this.deps.subscriptions.markUsed(device.id);
      outcomes.push({ platform: device.platform, kind: notice.kind, result });
    }
    return outcomes;
  }
}

/** Leva um aviso aos aparelhos de uma pessoa, gravando o envio antes para ele sair uma vez só. */
export class NoticeDelivery {
  private readonly devices: DeviceDelivery;

  constructor(private readonly deps: NoticeDeliveryDependencies) {
    this.devices = new DeviceDelivery(deps);
  }

  async deliver(
    delivery: Delivery,
    recipientDevices: readonly DeviceOfRecipient[],
    notice: ReminderNotice,
  ): Promise<DeliveryOutcome[]> {
    const devices = this.devices.reachable(recipientDevices);
    if (devices.length === 0) return [];
    if (!(await this.deps.deliveries.claim(delivery))) return [];
    return this.devices.send(devices, notice);
  }
}
