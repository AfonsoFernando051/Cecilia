import { ENTITLEMENTS, type PlanId } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { Entitlements } from './entitlements';
import type { AccountPlans } from './ports';

/** A fonte do plano de cada conta, como uma assinatura futura responderia. */
class PlansByAccount implements AccountPlans {
  readonly asked: string[] = [];

  constructor(private readonly plans: Readonly<Record<string, PlanId>>) {}

  async planOf(userId: string): Promise<PlanId> {
    this.asked.push(userId);
    return this.plans[userId] ?? 'free';
  }
}

describe('Entitlements (RF24, BR47)', () => {
  it('answers with the plan of the account and everything it grants', async () => {
    const plans = new PlansByAccount({ bruno: 'premium' });
    const entitlements = new Entitlements(plans);

    expect(await entitlements.of('bruno')).toEqual({
      planId: 'premium',
      entitlements: ENTITLEMENTS,
    });
    expect(plans.asked).toEqual(['bruno']);
  });

  it('gives an account on the free plan every entitlement, blocking nothing', async () => {
    const entitlements = new Entitlements(new PlansByAccount({}));

    expect(await entitlements.of('ana')).toEqual({ planId: 'free', entitlements: ENTITLEMENTS });
  });
});
