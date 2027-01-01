'use client';

import { queryKeys, type SetlistState } from '@missa/api-client';
import {
  checkRehearsalConversion,
  convertRehearsalSetlist,
  datesOfEvent,
  seriesIdOf,
  type MinistryEvent,
  type MomentsType,
  type RehearsalConversionRefusal,
  type RehearsalSetlistRefusal,
  type SetlistItem,
} from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useClock } from '../platform/services';
import { preparedEventType } from './prepared-event';
import { useMinistryEvents } from './queries';
import { useEventEditing, type EventEditing } from './use-event-editing';

/** O ensaio aberto, o evento que ele prepara e as músicas que vão junto. */
interface Prepared {
  readonly event: MinistryEvent;
  readonly ministryName: string | undefined;
  readonly type: MomentsType;
  readonly items: readonly SetlistItem[];
}

export type RehearsalConversion =
  | Exclude<EventEditing, { state: 'ready' }>
  /** Uma lista livre não diz em que evento o ensaio se transformaria. */
  | { readonly state: 'without-moments'; readonly event: MinistryEvent }
  /** Não dá para transformar, mas dá para criar outro evento a partir dele. */
  | (Prepared & {
      readonly state: 'blocked';
      readonly reason: RehearsalConversionRefusal | RehearsalSetlistRefusal;
    })
  | (Prepared & {
      readonly state: 'ready';
      /** Quem aceitou um convite para o ensaio passa a ver o evento novo. */
      readonly guestCount: number;
      reload(): void;
    });

/**
 * O ensaio que vai se transformar na missa, no retiro ou no casamento que ele prepara (BR77), ou
 * por que isso não é possível. O servidor confere tudo de novo.
 */
export function useRehearsalConversion(eventId: string): RehearsalConversion {
  const api = useApi();
  const now = useClock()();
  const editing = useEventEditing(eventId);
  const event = editing.state === 'ready' ? editing.event : null;
  const setlistId = event ? seriesIdOf(event) : '';
  const setlist = useQuery({
    queryKey: queryKeys.setlist(setlistId),
    queryFn: () => api.setlists.get(setlistId),
    enabled: event !== null,
    staleTime: 0,
  });
  // Fixo até `reload`, como o evento: depois de gravar, a leitura nova já é a do evento novo.
  const [opened, setOpened] = useState<SetlistState | null>(null);
  // O tipo decide o formulário: um rascunho guardado de antes não serve.
  if (!opened && setlist.isFetchedAfterMount && setlist.data) setOpened(setlist.data);
  const events = useMinistryEvents(event?.ministryId);
  const guests = useQuery({
    queryKey: queryKeys.eventGuests(eventId),
    queryFn: () => api.guests.of(eventId),
    enabled: event !== null,
  });

  if (editing.state !== 'ready') return editing;
  if (!opened || !events.data) {
    const failed = [setlist, events].find(({ isError }) => isError);
    return failed
      ? { state: 'error', error: failed.error, retry: () => void failed.refetch() }
      : { state: 'loading' };
  }

  const { draft, published, canEdit } = opened;
  const type = preparedEventType(editing.event, opened);
  if (!type) return { state: 'without-moments', event: editing.event };
  const prepared = {
    event: editing.event,
    ministryName: editing.ministryName,
    type,
    items: canEdit ? draft.items : (published?.items ?? []),
  };
  const dates = datesOfEvent(events.data, editing.event);
  const converted = convertRehearsalSetlist({ ...draft, momentsType: type }, published);
  const reason =
    checkRehearsalConversion(editing.event, dates.length, now) ??
    (converted.ok ? null : converted.error);
  if (reason) return { state: 'blocked', ...prepared, reason };
  return {
    state: 'ready',
    ...prepared,
    guestCount: guests.data?.guests.length ?? 0,
    reload: () => {
      editing.reload();
      void setlist.refetch().then(({ data }) => {
        if (data) setOpened(data);
      });
    },
  };
}
