'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/**
 * O plano da conta e o que ele libera, como o servidor responde (RF24, ADR-046). Só a tela de
 * Planos o lê: nenhum recurso espera por ele, e a falha da consulta não tira acesso a nada
 * (BR48). A chave fica fora de `me`, para a troca de conta apagar o plano da anterior.
 */
export function useMyPlan() {
  const api = useApi();
  const query = useQuery({ queryKey: queryKeys.myPlan, queryFn: () => api.plans.mine() });
  return {
    /** `null` enquanto não se sabe. */
    plan: query.data ?? null,
    loading: query.isPending,
    error: query.isError ? query.error : null,
    retry: () => void query.refetch(),
  };
}
