'use client';

import { isApiError, queryKeys, type Roster, type RosterReply } from '@missa/api-client';
import {
  checkRosterAnswer,
  checkRosterChange,
  type MinistryEvent,
  type RosterFunctions,
} from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { describeError } from '../errors/describe-error';
import { useEventPermissions } from '../events/use-event-permissions';
import { useApi, useClock, useMessages } from '../platform/services';
import { useSession } from '../session/session';

const ANSWERS = ['going', 'not_going', 'pending'] as const;

function summaryOf({ entries }: Roster, t: Messages): string {
  return ANSWERS.flatMap((answer) => {
    const count = entries.filter((entry) => entry.answer === answer).length;
    return count > 0 ? [t.roster.summary[answer](count)] : [];
  }).join(' · ');
}

function failureOf(error: unknown, t: Messages): string {
  const refusal = isApiError(error) ? t.roster.refusals[error.message] : undefined;
  return refusal ?? describeError(error, t).message;
}

/**
 * A escala desta data do evento (BR59): quem está nela, a resposta da própria pessoa e, para quem
 * gerencia eventos, as mudanças. O servidor confere cada uma.
 */
export function useRoster(event: MinistryEvent) {
  const t = useMessages();
  const api = useApi();
  const clock = useClock();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const permissions = useEventPermissions(event.ministryId);
  const queryKey = queryKeys.roster(event.id);
  const roster = useQuery({ queryKey, queryFn: () => api.rosters.get(event.id) });
  const ministry = useQuery({
    queryKey: queryKeys.ministry(event.ministryId),
    queryFn: () => api.ministries.get(event.ministryId),
  });

  const change = useMutation({
    mutationFn: async (send: () => Promise<Roster>) => {
      // Uma leitura em andamento não pode trazer de volta a escala de antes.
      await queryClient.cancelQueries({ queryKey });
      return send();
    },
    onSuccess: (changed) => queryClient.setQueryData(queryKey, changed),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.rosterInvitations }),
  });
  /** `true` quando o servidor gravou. */
  const run = (send: () => Promise<Roster>) =>
    change.mutateAsync(send).then(
      () => true,
      () => false,
    );

  const entries = roster.data?.entries ?? null;
  const own = entries?.find(({ userId }) => userId === user?.id);
  const now = clock();
  return {
    /** `null` enquanto não se sabe. */
    entries,
    summary: roster.data ? summaryOf(roster.data, t) : '',
    own,
    canAnswer: checkRosterAnswer(event, now) === null,
    canChange: permissions.canManageEvents && checkRosterChange(event, now) === null,
    /** Quem participa do ministério e ainda não está na escala. */
    available: (ministry.data?.members ?? []).filter(
      ({ userId, status }) =>
        status === 'active' && !entries?.some((entry) => entry.userId === userId),
    ),
    usedFunctions: roster.data?.usedFunctions ?? [],
    loadError: entries ? null : roster.error,
    retry: () => void roster.refetch(),
    saving: change.isPending,
    /** Por que a última mudança não foi gravada. */
    failure: change.isError ? failureOf(change.error, t) : null,
    clearFailure: () => change.reset(),
    answer: (reply: RosterReply) => run(() => api.rosters.answer(event.id, reply)),
    assign: (userId: string, functions: RosterFunctions) =>
      run(() => api.rosters.assign(event.id, userId, functions)),
    remove: (userId: string) => run(() => api.rosters.remove(event.id, userId)),
  };
}

export type RosterController = ReturnType<typeof useRoster>;
