import { ApplicationError } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type { PushChannels, PushPlatform, PushSubscriptionRepository } from './ports';

export interface PushSubscriptionsDependencies {
  readonly subscriptions: PushSubscriptionRepository;
  readonly channels: Pick<PushChannels, 'enabled'>;
  readonly ids: Ids;
  readonly transactions: Transactions;
}

export interface DeviceActivation {
  readonly userId: string;
  readonly sessionId: string;
  readonly platform: PushPlatform;
  readonly token: string;
}

/**
 * Os aparelhos que recebem os avisos. A ativação pertence à sessão: sair, a sessão encerrada pelo
 * servidor, a troca de senha e a exclusão da conta a desfazem (BR45).
 */
export class PushSubscriptions {
  constructor(private readonly deps: PushSubscriptionsDependencies) {}

  config(): { channels: readonly PushPlatform[] } {
    return { channels: this.deps.channels.enabled() };
  }

  async subscribe(activation: DeviceActivation): Promise<void> {
    if (!this.deps.channels.enabled().includes(activation.platform)) {
      throw new ApplicationError('unavailable', 'push-unavailable');
    }
    const subscription = { id: this.deps.ids.next(), ...activation };
    await this.deps.transactions.run(() => this.deps.subscriptions.register(subscription));
  }

  /** Se o aparelho desta sessão recebe os avisos: uma sessão nova nunca recebe (BR45). */
  async current(sessionId: string): Promise<{ active: boolean }> {
    return { active: await this.deps.subscriptions.hasDevice(sessionId) };
  }

  unsubscribe(sessionId: string): Promise<void> {
    return this.deps.subscriptions.removeOfSession(sessionId);
  }
}
