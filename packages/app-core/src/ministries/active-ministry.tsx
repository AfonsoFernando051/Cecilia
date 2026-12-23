'use client';

import { queryKeys, type MinistrySummary } from '@missa/api-client';
import type { Capability } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';
import { useApi, useMessages, useMinistryChoice } from '../platform/services';
import { withShownName } from './shown-name';

interface ActiveMinistryState {
  readonly selectedId: string | null;
  select(ministryId: string | null): void;
}

const ActiveMinistryContext = createContext<ActiveMinistryState | null>(null);

export function ActiveMinistryProvider({ children }: { children: ReactNode }) {
  const choice = useMinistryChoice();
  const [selectedId, setSelectedId] = useState<string | null>(() => choice?.read() ?? null);
  const select = useCallback(
    (ministryId: string | null) => {
      choice?.write(ministryId);
      setSelectedId(ministryId);
    },
    [choice],
  );
  return <ActiveMinistryContext value={{ selectedId, select }}>{children}</ActiveMinistryContext>;
}

function useSelection(): ActiveMinistryState {
  const state = use(ActiveMinistryContext);
  if (!state) throw new Error('ActiveMinistryProvider ausente');
  return state;
}

/** Só troca o ministério em uso, sem ler a lista; `null` volta ao "Meu espaço". */
export const useSelectMinistry = () => useSelection().select;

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

/**
 * Ministério em uso. Sem escolha, é o espaço pessoal: quem participa de vários ministérios entra
 * sempre no "Meu espaço" (BR20). Alternar não mistura dados: cada consulta é escopada pelo ID (RF02).
 */
export function useActiveMinistry(): ActiveMinistry {
  const api = useApi();
  const t = useMessages();
  const state = useSelection();
  const query = useQuery({
    queryKey: queryKeys.ministries,
    queryFn: () => api.ministries.listMine(),
    select: (mine) =>
      mine.map((summary) => ({ ...summary, ministry: withShownName(summary.ministry, t) })),
  });
  const ministries = query.data ?? [];
  const active =
    ministries.find((m) => m.ministry.id === state.selectedId) ??
    ministries.find((m) => m.ministry.kind === 'personal') ??
    ministries[0] ??
    null;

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
