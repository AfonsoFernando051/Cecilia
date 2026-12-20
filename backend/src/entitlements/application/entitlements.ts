import { entitlementsOf, type AccountEntitlements } from '@missa/domain';
import type { AccountPlans } from './ports';

/**
 * O plano da conta e o que ele libera: o servidor decide, nunca o aparelho (RF24). A regra de
 * cada plano é a do domínio, a mesma da demonstração (BR47).
 */
export class Entitlements {
  constructor(private readonly plans: AccountPlans) {}

  async of(userId: string): Promise<AccountEntitlements> {
    return entitlementsOf(await this.plans.planOf(userId));
  }
}
