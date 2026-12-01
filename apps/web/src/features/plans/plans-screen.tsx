'use client';

import { queryKeys } from '@missa/api-client';
import { entitlementLabels } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useId } from 'react';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { useApi } from '../../providers/data-provider';
import type { Plan } from '@missa/domain';

function PlanSection({ plan, current }: { plan: Plan; current: boolean }) {
  const id = useId();
  return (
    <section className="panel grid content-start gap-3 p-4" aria-labelledby={id}>
      <h2 id={id}>{plan.name}</h2>
      {current && <span className="badge badge-success justify-self-start">Seu plano</span>}
      <ul className="grid gap-2">
        {plan.entitlements.map((entitlement) => (
          <li key={entitlement} className="flex items-start gap-2">
            <Check aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 text-success" />
            {entitlementLabels[entitlement]}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Planos modelados sem cobrança nem preços (RF24, PRD). */
export function PlansScreen() {
  const api = useApi();
  const plans = useQuery({ queryKey: queryKeys.plans, queryFn: () => api.plans.list() });
  const mine = useQuery({ queryKey: queryKeys.myPlan, queryFn: () => api.plans.mine() });

  return (
    <>
      <PageHeader
        title="Planos"
        description={
          <p>
            Preços, limites e cobrança ainda não foram definidos. O acesso offline essencial é
            gratuito.
          </p>
        }
      />
      {plans.isPending && <LoadingState />}
      {plans.isError && <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />}
      <div className="grid gap-4 md:grid-cols-2">
        {plans.data?.map((plan) => (
          <PlanSection key={plan.id} plan={plan} current={mine.data?.planId === plan.id} />
        ))}
      </div>
    </>
  );
}
