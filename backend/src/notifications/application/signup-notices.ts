import { abbreviatedName } from '@missa/domain';
import {
  DeviceDelivery,
  type DispatchReport,
  type NoticeDeliveryDependencies,
} from './notice-delivery';
import type { SignupPushSource } from './ports';

const HOUR_MS = 60 * 60 * 1000;
/** Depois de uma parada do servidor, só o que ainda é novidade; o resto fica para o resumo. */
export const SIGNUP_NOTICE_WINDOW_MS = HOUR_MS;
const KEPT_FOR_MS = 24 * HOUR_MS;

export interface SignupNoticesDependencies extends Omit<NoticeDeliveryDependencies, 'deliveries'> {
  readonly source: SignupPushSource;
}

/**
 * Uma rodada dos avisos de contas novas (BR85, ADR-060): uma notificação por pessoa com todas as
 * contas da rodada, para muitos cadastros juntos não virarem muitos avisos. O cadastro não espera
 * nem depende dela.
 */
export class SignupNotices {
  private readonly delivery: DeviceDelivery;

  constructor(private readonly deps: SignupNoticesDependencies) {
    this.delivery = new DeviceDelivery(deps);
  }

  async run(): Promise<DispatchReport> {
    const outcomes = [];
    for (const { userId, devices } of await this.deps.source.pushRecipients()) {
      const reachable = this.delivery.reachable(devices);
      if (reachable.length === 0) continue;
      const newcomers = await this.deps.source.claimNewcomers(userId, SIGNUP_NOTICE_WINDOW_MS);
      if (newcomers.length === 0) continue;
      const names = newcomers.map(abbreviatedName);
      outcomes.push(...(await this.delivery.send(reachable, { kind: 'signup', names })));
    }
    await this.deps.source.forgetNoticesOlderThan(KEPT_FOR_MS);
    return { outcomes };
  }
}
