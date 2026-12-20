import { useMessages, useMyPlan } from '@missa/app-core';
import type { AccountEntitlements } from '@missa/domain';
import { Badge } from '../../ui/badge';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';

function PlanPanel({ plan }: { plan: AccountEntitlements }) {
  const t = useMessages();
  return (
    <Panel>
      <Heading>{t.plans.names[plan.planId]}</Heading>
      <Badge label={t.plans.yours} tone="success" />
      {plan.entitlements.map((entitlement) => (
        <Body key={entitlement}>• {t.entitlements[entitlement]}</Body>
      ))}
    </Panel>
  );
}

/** O plano da conta, como o servidor responde, sem preço nem compra (RF24, BR48). */
export function PlansScreen() {
  const t = useMessages();
  const { plan, loading, error, retry } = useMyPlan();

  return (
    <Screen title={t.navigation.plans} back>
      <Muted>{t.plans.intro}</Muted>
      {loading && <LoadingState />}
      {error !== null && (
        <ErrorState error={error} onRetry={retry}>
          {plan === null && <Body>{t.plans.unknown}</Body>}
        </ErrorState>
      )}
      {plan && <PlanPanel plan={plan} />}
    </Screen>
  );
}
