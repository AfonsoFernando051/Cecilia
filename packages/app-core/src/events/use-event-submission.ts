'use client';

import { queryKeys } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';
import {
  isIsoDate,
  validateEventDraft,
  type EventDraftErrors,
  type EventFormValues,
} from './event-draft';
import { toUtcIso } from './event-time';

export type EventTarget =
  | { readonly kind: 'new'; readonly ministryId: string }
  /** `event` é a versão aberta no formulário; mudanças posteriores geram conflito. */
  | { readonly kind: 'existing'; readonly event: MinistryEvent };

/** Valida, converte o horário local e grava o evento, atualizando o que está em tela. */
export function useEventSubmission(target: EventTarget) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<EventDraftErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const submit = async (values: EventFormValues): Promise<MinistryEvent | null> => {
    const { type, title, date, time, location, timezone } = values;
    const draft = {
      type,
      title,
      endDate: values.endDate,
      endTime: values.endTime,
      date: isIsoDate(date) ? date : null,
      time,
      location,
    };
    const found = validateEventDraft(draft, t);
    setErrors(found);
    const startsAt = toUtcIso(date, time, timezone);
    if (Object.keys(found).length > 0 || !startsAt) return null;

    setPending(true);
    setFailure(null);
    // Um término digitado antes de trocar o tipo não vai junto.
    const isRetreat = type === 'retreat';
    const endDate = isRetreat ? values.endDate : null;
    const endTime = isRetreat ? values.endTime : null;
    const fields = { title, startsAt, endDate, endTime, timezone, location };
    try {
      const saved =
        target.kind === 'new'
          ? await api.events.create({ ...fields, type, ministryId: target.ministryId })
          : await api.events.update(target.event.id, fields, target.event.version);
      queryClient.setQueryData(queryKeys.event(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: queryKeys.events(saved.ministryId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.locationsOf(saved.ministryId) });
      // `pending` continua ligado: a tela navega e um segundo envio não deve acontecer.
      return saved;
    } catch (caught) {
      setFailure(caught);
      setPending(false);
      return null;
    }
  };

  return { errors, failure, pending, submit };
}
