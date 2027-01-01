'use client';

import { queryKeys, type UpdateEventInput } from '@missa/api-client';
import { seriesIdOf, type MinistryEvent, type RecurrenceRule } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';
import {
  repeats,
  validateEventDraft,
  type EventDraftErrors,
  type EventFormValues,
} from './event-draft';
import { refreshOtherDates } from './refresh-other-dates';
import { repeatRuleOf } from './repeat-choice';
import { toEventDate } from './to-event-date';

export type EventTarget =
  | { readonly kind: 'new'; readonly ministryId: string }
  /** `event` é a versão aberta no formulário; mudanças posteriores geram conflito. */
  | { readonly kind: 'existing'; readonly event: MinistryEvent }
  /** Um ensaio que se transforma no evento que ele prepara (BR77). */
  | { readonly kind: 'conversion'; readonly event: MinistryEvent };

/** Valida, converte o horário local e grava o evento, atualizando o que está em tela. */
export function useEventSubmission(target: EventTarget) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<EventDraftErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  /** A repetição nasce com as ocorrências; a tela abre a primeira (ADR-043). */
  const createRecurrence = async (
    ministryId: string,
    { type, title, location, timezone, time }: EventFormValues,
    rule: RecurrenceRule,
  ): Promise<MinistryEvent> => {
    const created = await api.recurrences.create({
      ministryId,
      type,
      title,
      location,
      timezone,
      startTime: time,
      rule,
    });
    return created.firstOccurrence;
  };

  const change = (
    { kind, event }: Exclude<EventTarget, { kind: 'new' }>,
    fields: UpdateEventInput,
  ): Promise<MinistryEvent> =>
    kind === 'conversion'
      ? api.events.convertRehearsal(event.id, fields, event.version)
      : api.events.update(event.id, fields, event.version);

  const submit = async (values: EventFormValues): Promise<MinistryEvent | null> => {
    const { type, title, location, timezone } = values;
    const found = validateEventDraft(values, t);
    setErrors(found);
    const date = toEventDate(values, { type, timezone });
    const otherDates = values.otherDates.flatMap(
      (other) => toEventDate(other, { type, timezone }) ?? [],
    );
    if (Object.keys(found).length > 0 || !date) return null;

    setPending(true);
    setFailure(null);
    const fields = { title, ...date, timezone, location };
    const rule =
      target.kind === 'new' && repeats(values) ? repeatRuleOf(values.repeat, values.date) : null;
    try {
      const saved =
        target.kind !== 'new'
          ? await change(target, fields)
          : rule
            ? await createRecurrence(target.ministryId, values, rule)
            : await api.events.create({
                ...fields,
                type,
                ministryId: target.ministryId,
                otherDates,
              });
      queryClient.setQueryData(queryKeys.event(saved.id), saved);
      await refreshOtherDates(queryClient, saved);
      await queryClient.invalidateQueries({ queryKey: queryKeys.events(saved.ministryId) });
      // O repertório do ensaio mudou de forma com ele (BR77).
      if (target.kind === 'conversion') {
        await queryClient.resetQueries({ queryKey: queryKeys.setlist(seriesIdOf(saved)) });
      }
      // A data nova pode ter desfeito as respostas da escala (BR59).
      if (target.kind !== 'new') {
        await queryClient.invalidateQueries({ queryKey: queryKeys.roster(saved.id) });
        await queryClient.invalidateQueries({ queryKey: queryKeys.rosterInvitations });
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.locationsOf(saved.ministryId) });
      if (rule) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.recurrences(saved.ministryId) });
      }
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
