import { ApplicationError } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type {
  NativePushPlatform,
  NewPushSubscription,
  PushAddress,
  PushChannels,
  PushSubscriptionMetrics,
  PushSubscriptionRepository,
} from './ports';

export interface PushSubscriptionsDependencies {
  readonly subscriptions: PushSubscriptionRepository;
  readonly channels: Pick<PushChannels, 'enabled' | 'webPushPublicKey' | 'accepts'>;
  readonly ids: Ids;
  readonly transactions: Transactions;
  readonly metrics: PushSubscriptionMetrics;
}

export type DeviceActivation = {
  readonly userId: string;
  readonly sessionId: string;
} & PushAddress;

export interface PushConfig {
  /**
   * As plataformas do app com serviço de push. O navegador fica de fora, e se guia pela chave: os
   * apps já instalados recusam uma plataforma que não conhecem.
   */
  readonly channels: readonly NativePushPlatform[];
  /** A chave pública VAPID; `null` com o canal do navegador desligado. */
  readonly webPushPublicKey: string | null;
}

/**
 * Os aparelhos que recebem os avisos. A ativação pertence à sessão: sair, a sessão encerrada pelo
 * servidor, a troca de senha e a exclusão da conta a desfazem (BR45).
 */
export class PushSubscriptions {
  constructor(private readonly deps: PushSubscriptionsDependencies) {}

  config(): PushConfig {
    const { channels } = this.deps;
    return {
      channels: channels.enabled().filter((platform) => platform !== 'web'),
      webPushPublicKey: channels.webPushPublicKey(),
    };
  }

  async subscribe(activation: DeviceActivation): Promise<void> {
    const subscription = this.accepted(activation);
    await this.deps.transactions.run(() => this.deps.subscriptions.register(subscription));
    this.deps.metrics.subscription(activation.platform, 'active');
  }

  /**
   * O endereço novo de um aparelho que a pessoa já ativou. Uma sessão que ela desativou, talvez
   * noutra aba, continua desativada: renovar nunca ativa (BR45).
   */
  async renew(activation: DeviceActivation): Promise<{ active: boolean }> {
    const subscription = this.accepted(activation);
    const active = await this.deps.transactions.run(() =>
      this.deps.subscriptions.renew(subscription),
    );
    if (active) this.deps.metrics.subscription(activation.platform, 'active');
    return { active };
  }

  private accepted(activation: DeviceActivation): NewPushSubscription {
    const { channels, metrics } = this.deps;
    const { platform } = activation;
    if (!channels.enabled().includes(platform)) {
      metrics.subscription(platform, 'unavailable');
      throw new ApplicationError('unavailable', 'push-unavailable');
    }
    if (!channels.accepts(activation)) {
      metrics.subscription(platform, 'refused');
      throw new ApplicationError('invalid', 'invalid-push-subscription');
    }
    return { id: this.deps.ids.next(), ...activation };
  }

  /**
   * Se o aparelho desta sessão recebe os avisos: uma sessão nova nunca recebe (BR45). `expired`: a
   * pessoa o ativou, mas o endereço dele deixou de valer, e falta renová-lo.
   */
  async current(sessionId: string): Promise<{ active: boolean; expired: boolean }> {
    const state = await this.deps.subscriptions.deviceState(sessionId);
    return { active: state === 'active', expired: state === 'expired' };
  }

  unsubscribe(sessionId: string): Promise<void> {
    return this.deps.transactions.run(() => this.deps.subscriptions.removeOfSession(sessionId));
  }
}
