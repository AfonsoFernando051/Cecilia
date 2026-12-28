'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useApi, useClock } from '../platform/services';

/**
 * O que ainda espera a resposta da pessoa, de todos os ministérios, para o Início: o aviso por push
 * só chega a quem o ativou. Se a leitura falha, o Início segue sem isto, e a tela do evento diz.
 */
export function useRosterInvitations() {
  const api = useApi();
  const clock = useClock();
  const { ministries } = useActiveMinistry();
  const pending = useQuery({
    queryKey: queryKeys.rosterInvitations,
    queryFn: () => api.rosters.pending(),
  });
  const now = clock().getTime();
  const waiting = (pending.data ?? [])
    .filter(({ event }) => Date.parse(event.startsAt) > now)
    .map((invitation) => ({
      ...invitation,
      ministryName: ministries.find(({ ministry }) => ministry.id === invitation.event.ministryId)
        ?.ministry.name,
    }));
  return { waiting, isLoading: pending.isLoading };
}
