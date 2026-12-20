import { ApplicationError } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type {
  NativePushPlatform,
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
    const subscription = { id: this.deps.ids.next(), ...activation };
    await this.deps.transactions.run(() => this.deps.subscriptions.register(subscription));
    metrics.subscription(platform, 'active');
  }

  /** Se o aparelho desta sessão recebe os avisos: uma sessão nova nunca recebe (BR45). */
  async current(sessionId: string): Promise<{ active: boolean }> {
    return { active: await this.deps.subscriptions.hasDevice(sessionId) };
  }

  unsubscribe(sessionId: string): Promise<void> {
    return this.deps.subscriptions.removeOfSession(sessionId);
  }
}
