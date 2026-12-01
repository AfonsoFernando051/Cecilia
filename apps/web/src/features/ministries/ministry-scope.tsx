'use client';

import type { MinistrySummary } from '@missa/api-client';
import type { Capability } from '@missa/domain';
import type { ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { useActiveMinistry } from './active-ministry';

export interface MinistryContextValue {
  readonly ministry: MinistrySummary;
  can(capability: Capability): boolean;
}

/** Mostra carregamento ou erro até existir um ministério ativo e então entrega-o à tela. */
export function MinistryScope({
  children,
}: {
  children: (value: MinistryContextValue) => ReactNode;
}) {
  const { active, loaded, error, retry, can } = useActiveMinistry();
  if (active) return <>{children({ ministry: active, can })}</>;
  if (!loaded && error) return <ErrorState error={error} onRetry={retry} />;
  return <LoadingState />;
}
