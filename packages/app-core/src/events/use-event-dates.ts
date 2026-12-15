'use client';

import { datesOfEvent, isEventEditable, type MinistryEvent } from '@missa/domain';
import { useMinistryEvents } from './queries';

export interface EventDates {
  /** Todas as datas do evento, em ordem, com a aberta e as canceladas. */
  readonly dates: readonly MinistryEvent[];
  /** Há outra data de pé: o repertório e o título desta são também os dela (BR39). */
  readonly repeats: boolean;
}

/** As datas do mesmo evento. Enquanto a lista não chega, só a que está aberta. */
export function useEventDates(event: MinistryEvent): EventDates {
  const events = useMinistryEvents(event.ministryId);
  const dates = datesOfEvent(events.data ?? [], event);
  return {
    dates,
    repeats: dates.some((date) => date.id !== event.id && isEventEditable(date)),
  };
}
