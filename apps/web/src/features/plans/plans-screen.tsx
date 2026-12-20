'use client';

import { useMessages, useMyPlan } from '@missa/app-core';
import type { AccountEntitlements } from '@missa/domain';
import { Check } from 'lucide-react';
import { useId } from 'react';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';

function PlanSection({ plan }: { plan: AccountEntitlements }) {
  const t = useMessages();
  const id = useId();
  return (
    <section className="panel grid max-w-xl content-start gap-3 p-4" aria-labelledby={id}>
      <h2 id={id}>{t.plans.names[plan.planId]}</h2>
      <span className="badge badge-success justify-self-start">{t.plans.yours}</span>
      <ul className="grid gap-2">
        {plan.entitlements.map((entitlement) => (
          <li key={entitlement} className="flex items-start gap-2">
            <Check aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 text-success" />
            {t.entitlements[entitlement]}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** O plano da conta, como o servidor responde, sem preço nem compra (RF24, BR48). */
export function PlansScreen() {
  const t = useMessages();
  const { plan, loading, error, retry } = useMyPlan();

  return (
    <>
      <PageHeader title={t.navigation.plans} description={<p>{t.plans.intro}</p>} />
      {loading && <LoadingState />}
      {error !== null && (
        <>
          <ErrorState error={error} onRetry={retry} />
          <p className="text-muted-foreground">{t.plans.unknown}</p>
        </>
      )}
      {plan && <PlanSection plan={plan} />}
    </>
  );
}
