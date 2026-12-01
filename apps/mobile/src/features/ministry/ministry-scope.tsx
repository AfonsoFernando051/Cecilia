import type { MinistrySummary } from '@missa/api-client';
import { useActiveMinistry } from '@missa/app-core';
import type { Capability } from '@missa/domain';
import type { ReactNode } from 'react';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';

export interface MinistryScopeValue {
  readonly ministry: MinistrySummary;
  can(capability: Capability): boolean;
}

/** Mostra carregamento ou erro até existir um ministério ativo. */
export function MinistryScope({
  title,
  back,
  children,
}: {
  title: string;
  back?: boolean;
  children: (value: MinistryScopeValue) => ReactNode;
}) {
  const { active, loaded, error, retry, can } = useActiveMinistry();
  if (active) return <>{children({ ministry: active, can })}</>;
  return (
    <Screen title={title} back={back}>
      {!loaded && error ? <ErrorState error={error} onRetry={retry} /> : <LoadingState />}
    </Screen>
  );
}
