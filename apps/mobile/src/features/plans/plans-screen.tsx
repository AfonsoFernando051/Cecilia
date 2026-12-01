import { queryKeys } from '@missa/api-client';
import { useApi } from '@missa/app-core';
import { entitlementLabels } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '../../ui/badge';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';

/** Planos modelados sem cobrança nem preços (RF24, PRD). */
export function PlansScreen() {
  const api = useApi();
  const plans = useQuery({ queryKey: queryKeys.plans, queryFn: () => api.plans.list() });
  const mine = useQuery({ queryKey: queryKeys.myPlan, queryFn: () => api.plans.mine() });

  return (
    <Screen title="Planos" back>
      <Muted>
        Preços, limites e cobrança ainda não foram definidos. O acesso offline essencial é gratuito.
      </Muted>
      {plans.isPending && <LoadingState />}
      {plans.isError && <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />}
      {plans.data?.map((plan) => (
        <Panel key={plan.id}>
          <Heading>{plan.name}</Heading>
          {mine.data?.planId === plan.id && <Badge label="Seu plano" tone="success" />}
          {plan.entitlements.map((entitlement) => (
            <Body key={entitlement}>• {entitlementLabels[entitlement]}</Body>
          ))}
        </Panel>
      ))}
    </Screen>
  );
}
