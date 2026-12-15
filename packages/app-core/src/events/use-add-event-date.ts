'use client';

import { queryKeys, type EventDateInput } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';
import {
  eventFormValuesOf,
  nextDateValues,
  validateEventDate,
  type EventDateErrors,
  type EventDateValues,
} from './event-draft';
import { toEventDate } from './to-event-date';

/** Repete o evento em mais uma data, com o mesmo repertório (BR39). */
export function useAddEventDate(event: MinistryEvent) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const initial = nextDateValues(eventFormValuesOf(event));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<EventDateErrors>({});
  const mutation = useMutation({
    mutationFn: (date: EventDateInput) => api.events.addDate(event.id, date),
    onSuccess: (added) => {
      queryClient.setQueryData(queryKeys.event(added.id), added);
      return queryClient.invalidateQueries({ queryKey: queryKeys.events(added.ministryId) });
    },
  });

  const clear = () => {
    setValues(initial);
    setErrors({});
  };

  return {
    values,
    errors,
    failure: mutation.error,
    pending: mutation.isPending,
    /** A última data pedida entrou. */
    added: mutation.isSuccess,
    change: (field: keyof EventDateValues, value: string) =>
      setValues((current) => ({ ...current, [field]: value })),
    submit: async (): Promise<MinistryEvent | null> => {
      const found = validateEventDate(event.type, values, t);
      setErrors(found);
      const date = toEventDate(values, event);
      if (Object.keys(found).length > 0 || !date) return null;
      try {
        const added = await mutation.mutateAsync(date);
        clear();
        return added;
      } catch {
        // `failure` leva o motivo à tela, com o que foi preenchido.
        return null;
      }
    },
    /** Volta ao começo, como ao abrir. */
    reset: () => {
      clear();
      mutation.reset();
    },
  };
}
