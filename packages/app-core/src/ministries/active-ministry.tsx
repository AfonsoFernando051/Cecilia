'use client';

import { queryKeys, type MinistrySummary } from '@missa/api-client';
import type { Capability } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { createContext, use, useState, type ReactNode } from 'react';
import { useApi, useMessages } from '../platform/services';
import { withShownName } from './shown-name';

interface ActiveMinistryState {
  readonly selectedId: string | null;
  select(ministryId: string | null): void;
}

const ActiveMinistryContext = createContext<ActiveMinistryState | null>(null);

export function ActiveMinistryProvider({ children }: { children: ReactNode }) {
  const [selectedId, select] = useState<string | null>(null);
  return <ActiveMinistryContext value={{ selectedId, select }}>{children}</ActiveMinistryContext>;
}

export interface ActiveMinistry {
  readonly ministries: readonly MinistrySummary[];
  readonly active: MinistrySummary | null;
  readonly isPending: boolean;
  readonly error: unknown;
  /** Verdadeiro somente quando a lista foi carregada (mesmo vazia). */
  readonly loaded: boolean;
  retry(): void;
  select(ministryId: string | null): void;
  /** Apenas para UX; o servidor decide o acesso. */
  can(capability: Capability): boolean;
}

/** Ministério em uso. Alternar não mistura dados: cada consulta é escopada pelo ID (RF02). */
export function useActiveMinistry(): ActiveMinistry {
  const api = useApi();
  const t = useMessages();
  const state = use(ActiveMinistryContext);
  if (!state) throw new Error('ActiveMinistryProvider ausente');
  const query = useQuery({
    queryKey: queryKeys.ministries,
    queryFn: () => api.ministries.listMine(),
    select: (mine) =>
      mine.map((summary) => ({ ...summary, ministry: withShownName(summary.ministry, t) })),
  });
  const ministries = query.data ?? [];
  const active =
    ministries.find((m) => m.ministry.id === state.selectedId) ?? ministries[0] ?? null;

  return {
    ministries,
    active,
    isPending: query.isPending,
    error: query.error,
    loaded: query.data !== undefined,
    retry: () => void query.refetch(),
    select: state.select,
    can: (capability) => active?.capabilities.includes(capability) ?? false,
  };
}
