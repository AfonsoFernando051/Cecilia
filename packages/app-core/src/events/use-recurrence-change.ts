'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { localDateOf, type EventRecurrence, type MinistryEvent } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';
import {
  repeatRuleOf,
  repeatValuesOf,
  validateRepeat,
  type RepeatErrors,
  type RepeatValues,
} from './repeat-choice';
import { useEventPermissions } from './use-event-permissions';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** O que a pessoa muda em "Esta e as seguintes" (BR43). */
export interface RecurrenceChangeValues {
  readonly title: string;
  readonly time: string;
  readonly timezone: string;
  readonly location: string;
  readonly repeat: RepeatValues;
}

export interface RecurrenceChangeErrors {
  title?: string;
  time?: string;
  location?: string;
  repeat?: RepeatErrors;
}

/** O resultado na tela: a ocorrência aberta, se ainda existe, e quantas ficaram avulsas. */
export interface RecurrenceChangeResult {
  readonly kept: MinistryEvent | null;
  readonly releasedCount: number;
}

/** O formulário começa com a regra como ela é, vista da data aberta. */
export function recurrenceChangeValuesOf(
  recurrence: EventRecurrence,
  date: string,
): RecurrenceChangeValues {
  return {
    title: recurrence.title,
    time: recurrence.startTime,
    timezone: recurrence.timezone,
    location: recurrence.location,
    repeat: repeatValuesOf(recurrence.rule, date),
  };
}

function validate(values: RecurrenceChangeValues, date: string, t: Messages) {
  const errors: RecurrenceChangeErrors = {};
  if (!values.title.trim()) errors.title = t.events.missingTitle;
  if (!TIME.test(values.time)) errors.time = t.events.missingTime;
  if (!values.location.trim()) errors.location = t.events.missingLocation;
  const repeat = validateRepeat(values.repeat, date, t);
  return Object.keys(repeat).length > 0 ? { ...errors, repeat } : errors;
}

/**
 * "Esta e as seguintes" e "Encerrar a repetição" a partir da ocorrência aberta (BR43). A versão
 * é a da regra aberta: se outra pessoa a mudou, o servidor recusa.
 */
export function useRecurrenceChange(event: MinistryEvent, recurrence: EventRecurrence) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const { isPersonalSpace } = useEventPermissions(event.ministryId);
  const [errors, setErrors] = useState<RecurrenceChangeErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  // A data da regra, e não a do evento: "Só esta data" pode ter levado a ocorrência a outro dia.
  const fromDate = event.recurrenceDate ?? localDateOf(event.startsAt, recurrence.timezone);

  /** A aberta pode ter saído da repetição e sido apagada. */
  const keptOccurrence = async (): Promise<MinistryEvent | null> => {
    try {
      return await api.events.get(event.id);
    } catch (caught) {
      if (isApiError(caught) && caught.kind === 'not_found') return null;
      throw caught;
    }
  };

  const run = async (
    send: () => Promise<{ releasedCount: number }>,
  ): Promise<RecurrenceChangeResult | null> => {
    setPending(true);
    setFailure(null);
    try {
      const { releasedCount } = await send();
      const kept = await keptOccurrence();
      if (kept) queryClient.setQueryData(queryKeys.event(kept.id), kept);
      else queryClient.removeQueries({ queryKey: queryKeys.event(event.id) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.events(event.ministryId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.recurrences(event.ministryId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.recurrence(recurrence.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.anyEvent }),
        queryClient.invalidateQueries({ queryKey: queryKeys.anyRoster }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rosterInvitations }),
      ]);
      return { kept, releasedCount };
    } catch (caught) {
      // A tela mostra o motivo e mantém o que foi preenchido; recarregar é escolha da pessoa.
      setFailure(caught);
      return null;
    } finally {
      setPending(false);
    }
  };

  const change = async (values: RecurrenceChangeValues) => {
    const found = validate(values, fromDate, t);
    setErrors(found);
    const rule = repeatRuleOf(values.repeat, fromDate);
    if (Object.keys(found).length > 0 || !rule) return null;
    return run(() =>
      api.recurrences.change(
        recurrence.id,
        {
          fromDate,
          title: values.title.trim(),
          location: values.location.trim(),
          timezone: values.timezone,
          startTime: values.time,
          pattern: rule.pattern,
          end: rule.end,
        },
        recurrence.version,
      ),
    );
  };

  /** O horário novo desfaz as respostas de quem está na escala (BR59); no espaço pessoal não há. */
  const asksRosterAgain = ({ time, timezone }: RecurrenceChangeValues) =>
    !isPersonalSpace && (time !== recurrence.startTime || timezone !== recurrence.timezone);

  const end = () => run(() => api.recurrences.end(recurrence.id, fromDate, recurrence.version));

  return { asksRosterAgain, fromDate, errors, failure, pending, change, end };
}
